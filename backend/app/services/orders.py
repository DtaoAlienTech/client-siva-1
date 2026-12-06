import logging

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument

from app.core.cache import get_redis
from app.core.db import get_db
from app.models.common import utcnow
from app.models.order import Customer, Order, OrderItem, OrderStatus, ShippingAddress, StatusChange, Tracking
from app.services import cart as cart_svc
from app.services import notify
from app.services.cache import invalidate_catalog

log = logging.getLogger("orders")


async def _next_order_number() -> str:
    doc = await get_db().counters.find_one_and_update(
        {"_id": "order_number"}, {"$inc": {"seq": 1}},
        upsert=True, return_document=ReturnDocument.AFTER,
    )
    return f"SGK-{doc['seq']}"


async def _reserve_stock(items: list[dict]) -> None:
    """Atomically decrement stock per item; roll back everything if any item fails."""
    db = get_db()
    reserved: list[dict] = []
    for it in items:
        res = await db.products.update_one(
            {"_id": ObjectId(it["product_id"]), "is_active": True, "stock": {"$gte": it["quantity"]}},
            {"$inc": {"stock": -it["quantity"]}},
        )
        if res.modified_count != 1:
            for done in reserved:
                await db.products.update_one(
                    {"_id": ObjectId(done["product_id"])}, {"$inc": {"stock": done["quantity"]}}
                )
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Sorry, '{it['name']} {it['weight_grams']}g' just went out of stock. Please update your cart.",
            )
        reserved.append(it)


async def place_order(user_id: str, cart_token: str | None, customer: Customer,
                      address: ShippingAddress, notes: str) -> Order:
    if not cart_token:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your cart is empty")

    # one checkout at a time per cart (protects against double-click / double submit)
    r = get_redis()
    lock_key = f"lock:checkout:{cart_token}"
    if not await r.set(lock_key, "1", nx=True, ex=30):
        raise HTTPException(status.HTTP_409_CONFLICT, "Your order is already being placed")

    try:
        cart = await cart_svc.view(cart_token)
        if not cart["items"]:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your cart is empty")

        await _reserve_stock(cart["items"])

        now = utcnow()
        order = Order(
            order_number=await _next_order_number(),
            user_id=user_id,
            items=[OrderItem(**{k: it[k] for k in OrderItem.model_fields}) for it in cart["items"]],
            subtotal=cart["subtotal"],
            shipping_fee=cart["shipping_fee"],
            total=cart["total"],
            customer=customer,
            shipping_address=address,
            notes=notes,
            status=OrderStatus.PENDING_PAYMENT,
            status_history=[StatusChange(status=OrderStatus.PENDING_PAYMENT, at=now, note="Order placed")],
            created_at=now,
            updated_at=now,
        )
        res = await get_db().orders.insert_one(order.model_dump(by_alias=True, exclude={"id"}))
        order.id = str(res.inserted_id)

        await cart_svc.clear(cart_token)
        await invalidate_catalog()        # stock changed
        log.info("Order %s placed: ₹%s", order.order_number, order.total)
        return order
    finally:
        await r.delete(lock_key)


async def get_user_order(user_id: str, order_number: str) -> Order:
    # same 404 whether the order doesn't exist or belongs to someone else
    doc = await get_db().orders.find_one({"order_number": order_number, "user_id": user_id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return Order.model_validate(doc)


async def list_user_orders(user_id: str) -> list[Order]:
    cur = get_db().orders.find({"user_id": user_id}).sort("created_at", -1).limit(100)
    return [Order.model_validate(d) async for d in cur]


def order_public(order: Order) -> dict:
    data = order.model_dump(mode="json", by_alias=False, exclude={"user_id", "id", "payment"})
    data["payment_status"] = order.payment.status
    return data


# ── status changes (used by the admin panel) ───────────────────────
FLOW = [OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED, OrderStatus.PACKED,
        OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED]


async def update_order_status(order_number: str, new_status: OrderStatus, note: str = "",
                              tracking: Tracking | None = None) -> Order:
    """Move an order to its next stage, record it, restock on cancel, and email the customer."""
    db = get_db()
    doc = await db.orders.find_one({"order_number": order_number})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    current = OrderStatus(doc["status"])

    if current in (OrderStatus.DELIVERED, OrderStatus.CANCELLED):
        raise HTTPException(status.HTTP_409_CONFLICT, f"This order is already {current.value.replace('_', ' ')}.")
    if new_status == OrderStatus.CANCELLED:
        if current in (OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY):
            raise HTTPException(status.HTTP_409_CONFLICT, "An order that has already shipped cannot be cancelled.")
    elif FLOW.index(new_status) <= FLOW.index(current):
        raise HTTPException(status.HTTP_409_CONFLICT, "An order cannot move back to an earlier stage.")

    now = utcnow()
    change = StatusChange(status=new_status, at=now, note=note[:200])
    update: dict = {"$set": {"status": new_status.value, "updated_at": now},
                    "$push": {"status_history": change.model_dump()}}
    if tracking is not None:
        update["$set"]["tracking"] = tracking.model_dump()

    # only apply if nobody changed the status in the meantime
    res = await db.orders.update_one({"order_number": order_number, "status": current.value}, update)
    if res.modified_count != 1:
        raise HTTPException(status.HTTP_409_CONFLICT, "The order was just updated by someone else. Please reload.")

    if new_status == OrderStatus.CANCELLED:
        for it in doc["items"]:
            await db.products.update_one({"_id": ObjectId(it["product_id"])}, {"$inc": {"stock": it["quantity"]}})
        await invalidate_catalog()

    order = Order.model_validate(await db.orders.find_one({"order_number": order_number}))
    notify.order_event(order, new_status)
    log.info("Order %s: %s → %s", order_number, current.value, new_status.value)
    return order
