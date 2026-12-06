from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field

from app.api.guards import require_ordering
from app.core.ratelimit import rate_limit
from app.services import cart as cart_svc

router = APIRouter(prefix="/cart", tags=["cart"],
                   dependencies=[Depends(rate_limit("cart", limit=120, window_seconds=60))])

ProductId = Field(pattern=r"^[a-f0-9]{24}$")


class AddItem(BaseModel):
    product_id: str = ProductId
    quantity: int = Field(default=1, ge=1, le=cart_svc.MAX_QTY_PER_ITEM)


class SetQty(BaseModel):
    quantity: int = Field(ge=0, le=cart_svc.MAX_QTY_PER_ITEM)


@router.get("")
async def get_cart(request: Request):
    return await cart_svc.view(cart_svc.read_token(request))


@router.post("/items", dependencies=[Depends(require_ordering)])
async def add_item(body: AddItem, request: Request, response: Response):
    token = cart_svc.ensure_token(request, response)
    await cart_svc.add(token, body.product_id, body.quantity)
    return await cart_svc.view(token)


@router.patch("/items/{product_id}", dependencies=[Depends(require_ordering)])
async def update_item(product_id: str, body: SetQty, request: Request, response: Response):
    token = cart_svc.ensure_token(request, response)
    await cart_svc.set_qty(token, product_id, body.quantity)
    return await cart_svc.view(token)


@router.delete("/items/{product_id}", dependencies=[Depends(require_ordering)])
async def remove_item(product_id: str, request: Request):
    token = cart_svc.read_token(request)
    if token:
        await cart_svc.remove(token, product_id)
    return await cart_svc.view(token)


@router.delete("", dependencies=[Depends(require_ordering)])
async def clear_cart(request: Request):
    token = cart_svc.read_token(request)
    if token:
        await cart_svc.clear(token)
    return await cart_svc.view(None)
