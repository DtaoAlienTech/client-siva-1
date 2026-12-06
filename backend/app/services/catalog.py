from typing import Any

from bson import ObjectId
from pymongo import ASCENDING

from app.core.db import get_db
from app.models.category import Category
from app.models.product import Product
from app.models.settings import StoreSettings
from app.services.cache import cached

SORTS = {
    "default": [("sort_order", ASCENDING), ("weight_grams", ASCENDING)],
    "price_asc": [("price", ASCENDING), ("sort_order", ASCENDING)],
    "price_desc": [("price", -1), ("sort_order", ASCENDING)],
}


LOW_STOCK = 10


def product_public(doc: dict) -> dict[str, Any]:
    """Shape a product for the public store (hides exact stock)."""
    p = Product.model_validate(doc)
    data = p.model_dump(mode="json", exclude={"stock", "created_at", "rate_per_kg"})
    data["discount_percent"] = p.discount_percent
    data["in_stock"] = p.stock > 0
    data["stock_status"] = "out" if p.stock <= 0 else "low" if p.stock <= LOW_STOCK else "in"
    data["stock_left"] = p.stock if 0 < p.stock <= LOW_STOCK else None   # exact count only when running low
    data["image"] = p.images[0] if p.images else ""
    return data


async def list_categories() -> list[dict]:
    async def load():
        cur = get_db().categories.find({"is_active": True}).sort("sort_order", ASCENDING)
        return [Category.model_validate(d).model_dump(mode="json") async for d in cur]

    return await cached("categories", load)


async def list_products(category: str | None = None, q: str | None = None,
                        featured: bool | None = None, sort: str = "default") -> list[dict]:
    async def load():
        query: dict[str, Any] = {"is_active": True}
        if category:
            query["category"] = category
        if featured is not None:
            query["is_featured"] = featured
        if q:
            query["$text"] = {"$search": q}
        order = SORTS.get(sort, SORTS["default"])
        if category and sort == "default":
            order = [("weight_grams", ASCENDING), ("sort_order", ASCENDING)]   # one category: smallest size first
        cur = get_db().products.find(query).sort(order)
        return [product_public(d) async for d in cur]

    key = f"products:c={category or ''}:q={(q or '').lower()}:f={featured}:s={sort}"
    return await cached(key, load)


async def get_product(slug: str) -> dict | None:
    async def load():
        db = get_db()
        doc = await db.products.find_one({"slug": slug, "is_active": True})
        if not doc:
            return None
        data = product_public(doc)
        # other sizes in the same category → size selector on the product page
        cur = db.products.find(
            {"category": doc["category"], "is_active": True},
            {"slug": 1, "weight_grams": 1, "price": 1, "stock": 1},
        ).sort("weight_grams", ASCENDING)
        data["variants"] = [
            {"slug": v["slug"], "weight_grams": v["weight_grams"], "price": v["price"],
             "in_stock": v.get("stock", 0) > 0, "current": v["slug"] == slug}
            async for v in cur
        ]
        cat = await db.categories.find_one({"slug": doc["category"]}, {"name": 1})
        data["category_name"] = cat["name"] if cat else ""
        return data

    return await cached(f"product:{slug}", load)


async def get_products_by_ids(ids: list[str]) -> dict[str, dict]:
    """Raw active product docs keyed by id (no cache — used for pricing)."""
    oids = [ObjectId(i) for i in ids if ObjectId.is_valid(i)]
    if not oids:
        return {}
    cur = get_db().products.find({"_id": {"$in": oids}, "is_active": True})
    return {str(d["_id"]): d async for d in cur}


async def get_store_settings() -> StoreSettings:
    async def load():
        doc = await get_db().settings.find_one({"_id": "store"}) or {}
        doc.pop("_id", None)
        return StoreSettings.model_validate(doc).model_dump(mode="json")

    return StoreSettings.model_validate(await cached("settings", load))


def shipping_for(subtotal: int, s: StoreSettings) -> int:
    if subtotal == 0 or subtotal >= s.free_shipping_threshold:
        return 0
    return s.shipping_fee
