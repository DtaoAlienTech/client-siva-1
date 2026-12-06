from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.api.guards import require_ordering
from app.core.ratelimit import rate_limit
from app.models.order import Customer, OrderStatus, ShippingAddressIn
from app.models.user import User
from app.services import cart as cart_svc
from app.services import notify
from app.services import orders as order_svc
from app.services.auth import require_user

router = APIRouter(prefix="/orders", tags=["orders"])


class CheckoutIn(BaseModel):
    customer: Customer
    shipping_address: ShippingAddressIn
    notes: str = Field(default="", max_length=500)


@router.post("", status_code=201, dependencies=[Depends(require_ordering), Depends(rate_limit("checkout", limit=10, window_seconds=600))])
async def create_order(body: CheckoutIn, request: Request, user: User = Depends(require_user)):
    order = await order_svc.place_order(
        user.id, cart_svc.read_token(request), body.customer, body.shipping_address, body.notes.strip()
    )
    notify.order_event(order, OrderStatus.PENDING_PAYMENT)      # "Order placed" email
    return order_svc.order_public(order)


@router.get("")
async def my_orders(user: User = Depends(require_user)):
    return [order_svc.order_public(o) for o in await order_svc.list_user_orders(user.id)]


@router.get("/{order_number}", dependencies=[Depends(rate_limit("order_view", limit=60, window_seconds=60))])
async def get_order(order_number: str, user: User = Depends(require_user)):
    return order_svc.order_public(await order_svc.get_user_order(user.id, order_number))
