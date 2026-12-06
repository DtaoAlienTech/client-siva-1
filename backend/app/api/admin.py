"""Admin API: login, dashboard, orders (list / detail / status / tracking / payment)."""
import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field

from app.core.db import get_db
from app.core.ratelimit import rate_limit
from app.models.admin import AdminUser
from app.models.common import InModel, RawStr, utcnow
from app.models.order import Order, OrderStatus, PaymentStatus, Tracking
from app.services import admin_auth
from app.services import orders as order_svc
from app.services.admin_auth import require_admin

router = APIRouter(prefix="/admin", tags=["admin"])
IST = ZoneInfo("Asia/Kolkata")


class LoginIn(InModel):
    email: str = Field(min_length=3, max_length=254)
    password: RawStr = Field(min_length=1, max_length=128)


@router.post("/login", dependencies=[Depends(rate_limit("admin_login", 15, 600))])
async def login(body: LoginIn, response: Response):
    admin = await admin_auth.login(body.email, body.password, response)
    return {"email": admin.email, "name": admin.name}


@router.post("/logout")
async def logout(request: Request, response: Response):
    await admin_auth.logout(request, response)
    return {"ok": True}


@router.get("/me")
async def me(request: Request):
    admin = await admin_auth.current_admin(request)
    return {"admin": {"email": admin.email, "name": admin.name} if admin else None}


# everything below needs an admin session
guard = [Depends(require_admin)]


def _summary(d: dict) -> dict:
    a = d["shipping_address"]
    return {
        "order_number": d["order_number"], "created_at": d["created_at"], "status": d["status"],
        "payment_status": d.get("payment", {}).get("status", "pending"),
        "customer_name": d["customer"]["name"], "customer_phone": d["customer"]["phone"],
        "city": a["city"], "state": a["state"], "has_location": bool(a.get("location")),
        "item_count": sum(i["quantity"] for i in d["items"]), "total": d["total"],
    }


@router.get("/stats", dependencies=guard)
async def stats():
    db = get_db()
    by_status = {s.value: 0 for s in OrderStatus}
    async for g in await db.orders.aggregate([{"$group": {"_id": "$status", "n": {"$sum": 1}}}]):
        by_status[g["_id"]] = g["n"]
    rev = await (await db.orders.aggregate([{"$match": {"status": {"$ne": "cancelled"}}},
                                            {"$group": {"_id": None, "sum": {"$sum": "$total"}}}])).to_list(1)
    start_ist = datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    start = start_ist.astimezone(timezone.utc)
    recent = [_summary(d) async for d in db.orders.find().sort("created_at", -1).limit(6)]
    low = [{"id": str(p["_id"]), "name": p["name"], "weight_grams": p["weight_grams"], "stock": p["stock"]}
           async for p in db.products.find({"stock": {"$lt": 10}}).sort("stock", 1).limit(8)]
    return {
        "orders_total": sum(by_status.values()),
        "orders_today": await db.orders.count_documents({"created_at": {"$gte": start}}),
        "revenue": rev[0]["sum"] if rev else 0,
        "by_status": by_status,
        "needs_action": by_status["pending_payment"] + by_status["confirmed"] + by_status["packed"],
        "unread_messages": await db.contact_messages.count_documents({"is_read": False}),
        "products": await db.products.count_documents({}),
        "low_stock": low, "recent_orders": recent,
    }


@router.get("/orders", dependencies=guard)
async def list_orders(status: OrderStatus | None = None, q: str | None = Query(None, max_length=60),
                      page: int = Query(1, ge=1, le=10_000), limit: int = Query(20, ge=1, le=100)):
    query: dict = {}
    if status:
        query["status"] = status.value
    if q and q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"order_number": rx}, {"customer.name": rx}, {"customer.phone": rx},
                        {"customer.email": rx}, {"shipping_address.city": rx}, {"shipping_address.pincode": rx}]
    db = get_db()
    total = await db.orders.count_documents(query)
    cur = db.orders.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    return {"items": [_summary(d) async for d in cur], "total": total, "page": page,
            "pages": max(1, -(-total // limit))}


async def _order_or_404(number: str) -> dict:
    doc = await get_db().orders.find_one({"order_number": number})
    if not doc:
        raise HTTPException(404, "Order not found")
    return doc


def _full(order: Order, account_email: str | None) -> dict:
    data = order.model_dump(mode="json", exclude={"id"})
    data["account_email"] = account_email
    return data


async def _detail(number: str) -> dict:
    doc = await _order_or_404(number)
    user = await get_db().users.find_one({"_id": ObjectId(doc["user_id"])}, {"email": 1}) if ObjectId.is_valid(doc["user_id"]) else None
    return _full(Order.model_validate(doc), (user or {}).get("email"))


@router.get("/orders/{number}", dependencies=guard)
async def order_detail(number: str):
    return await _detail(number)


class StatusIn(InModel):
    status: OrderStatus
    note: str = Field(default="", max_length=200)
    tracking: Tracking | None = None


@router.patch("/orders/{number}/status", dependencies=guard)
async def set_status(number: str, body: StatusIn):
    """Move the order to a new stage. The customer is emailed automatically."""
    await order_svc.update_order_status(number, body.status, body.note.strip(), body.tracking)
    return await _detail(number)


@router.patch("/orders/{number}/tracking", dependencies=guard)
async def set_tracking(number: str, body: Tracking):
    """Correct courier details without changing the stage (no email)."""
    await _order_or_404(number)
    await get_db().orders.update_one({"order_number": number},
                                     {"$set": {"tracking": body.model_dump(), "updated_at": utcnow()}})
    return await _detail(number)


class PaymentIn(InModel):
    status: PaymentStatus
    method: str = Field(default="manual", max_length=30)


@router.patch("/orders/{number}/payment", dependencies=guard)
async def set_payment(number: str, body: PaymentIn):
    """Mark an order paid/unpaid by hand (until the online payment gateway is added)."""
    await _order_or_404(number)
    await get_db().orders.update_one({"order_number": number}, {"$set": {
        "payment.status": body.status.value, "payment.method": body.method, "updated_at": utcnow()}})
    return await _detail(number)
