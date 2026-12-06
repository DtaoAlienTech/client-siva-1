"""
Guest cart stored in Redis as a hash:  cart:{token} -> {product_id: quantity}
The token lives in an HttpOnly cookie. Prices are ALWAYS read from MongoDB,
never trusted from the browser.
"""
import secrets

from fastapi import HTTPException, Request, Response, status

from app.core.cache import get_redis
from app.core.config import get_settings
from app.services.catalog import get_products_by_ids, get_store_settings, shipping_for

COOKIE = "sg_cart"
TTL_SECONDS = 60 * 60 * 24 * 7          # 7 days
MAX_QTY_PER_ITEM = 50
MAX_LINES = 30


def _key(token: str) -> str:
    return f"cart:{token}"


def read_token(request: Request) -> str | None:
    token = request.cookies.get(COOKIE)
    # only accept tokens in the format we issue
    if token and 20 <= len(token) <= 64 and token.replace("-", "").replace("_", "").isalnum():
        return token
    return None


def ensure_token(request: Request, response: Response) -> str:
    token = read_token(request) or secrets.token_urlsafe(24)
    response.set_cookie(
        COOKIE, token, max_age=TTL_SECONDS, httponly=True, samesite="lax",
        secure=get_settings().is_production, path=get_settings().cookie_path,
    )
    return token


async def _raw(token: str | None) -> dict[str, int]:
    if not token:
        return {}
    data = await get_redis().hgetall(_key(token))
    return {pid: int(q) for pid, q in data.items()}


async def view(token: str | None) -> dict:
    raw = await _raw(token)
    products = await get_products_by_ids(list(raw))
    r = get_redis()

    items, subtotal, count = [], 0, 0
    for pid, qty in raw.items():
        p = products.get(pid)
        if p is None:                      # product deleted / hidden → drop silently
            await r.hdel(_key(token), pid)
            continue
        line_total = p["price"] * qty
        subtotal += line_total
        count += qty
        items.append({
            "product_id": pid,
            "slug": p["slug"],
            "name": p["name"],
            "weight_grams": p["weight_grams"],
            "variant_label": p.get("variant_label", ""),
            "image": (p.get("images") or [""])[0],
            "unit_price": p["price"],
            "original_price": p.get("original_price"),
            "quantity": qty,
            "line_total": line_total,
            "in_stock": p.get("stock", 0) >= qty,
            "max_quantity": min(MAX_QTY_PER_ITEM, p.get("stock", 0)),
        })

    s = await get_store_settings()
    shipping = shipping_for(subtotal, s)
    return {
        "items": items,
        "count": count,
        "subtotal": subtotal,
        "shipping_fee": shipping,
        "total": subtotal + shipping,
        "free_shipping_threshold": s.free_shipping_threshold,
        "amount_to_free_shipping": max(0, s.free_shipping_threshold - subtotal) if subtotal else s.free_shipping_threshold,
    }


async def _check_product(product_id: str, qty: int) -> None:
    p = (await get_products_by_ids([product_id])).get(product_id)
    if p is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    if p.get("stock", 0) < qty:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Only {p.get('stock', 0)} left in stock")


async def add(token: str, product_id: str, qty: int) -> None:
    raw = await _raw(token)
    if product_id not in raw and len(raw) >= MAX_LINES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cart is full")
    new_qty = raw.get(product_id, 0) + qty
    if new_qty > MAX_QTY_PER_ITEM:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"You can order up to {MAX_QTY_PER_ITEM} of each item")
    await _check_product(product_id, new_qty)
    await _set(token, product_id, new_qty)


async def set_qty(token: str, product_id: str, qty: int) -> None:
    if qty <= 0:
        await remove(token, product_id)
        return
    if product_id not in await _raw(token):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not in cart")
    await _check_product(product_id, qty)
    await _set(token, product_id, qty)


async def _set(token: str, product_id: str, qty: int) -> None:
    r = get_redis()
    await r.hset(_key(token), product_id, qty)
    await r.expire(_key(token), TTL_SECONDS)


async def remove(token: str, product_id: str) -> None:
    await get_redis().hdel(_key(token), product_id)


async def clear(token: str) -> None:
    await get_redis().delete(_key(token))
