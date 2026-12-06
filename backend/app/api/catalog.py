from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from app.services import catalog

router = APIRouter(tags=["catalog"])


@router.get("/categories")
async def categories():
    return await catalog.list_categories()


@router.get("/products")
async def products(
    category: str | None = Query(None, max_length=80, pattern=r"^[a-z0-9-]+$"),
    q: str | None = Query(None, min_length=1, max_length=60),
    featured: bool | None = None,
    sort: Literal["default", "price_asc", "price_desc"] = "default",
):
    return await catalog.list_products(category=category, q=q.strip() if q else None,
                                       featured=featured, sort=sort)


@router.get("/products/{slug}")
async def product(slug: str):
    data = await catalog.get_product(slug) if len(slug) <= 120 else None
    if not data:
        raise HTTPException(404, "Product not found")
    return data


@router.get("/store/settings")
async def store_settings():
    s = await catalog.get_store_settings()
    return s.model_dump(mode="json", exclude={"updated_at"})
