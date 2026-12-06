"""Admin API: products, image upload, contact messages, store settings."""
import asyncio
import io
import secrets
from pathlib import Path

from bson import ObjectId
from PIL import Image, ImageOps, UnidentifiedImageError
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

from app.core.db import get_db
from app.core.ratelimit import rate_limit
from app.models.common import utcnow
from app.models.product import Product, ProductBase, price_for
from app.models.settings import StoreSettings
from app.services.admin_auth import require_admin
from app.services.cache import invalidate_catalog

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

UPLOAD_DIR = Path("/app/uploads")
MAX_IMAGE = 5 * 1024 * 1024


def _oid(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Not found")
    return ObjectId(value)


# ── Products ────────────────────────────────────────────────────
def _product_out(d: dict) -> dict:
    return Product.model_validate(d).model_dump(mode="json")


@router.get("/categories")
async def categories():
    return [{"slug": c["slug"], "name": c["name"]}
            async for c in get_db().categories.find().sort("sort_order", 1)]


@router.get("/products")
async def list_products():
    cur = get_db().products.find().sort([("sort_order", 1), ("name", 1), ("weight_grams", 1)])
    return [_product_out(d) async for d in cur]


@router.get("/products/{product_id}")
async def get_product(product_id: str):
    doc = await get_db().products.find_one({"_id": _oid(product_id)})
    if not doc:
        raise HTTPException(404, "Product not found")
    return _product_out(doc)


async def _check_category(slug: str) -> None:
    if not await get_db().categories.find_one({"slug": slug}, {"_id": 1}):
        raise HTTPException(422, "Unknown category")


@router.post("/products", status_code=201)
async def create_product(body: ProductBase):
    await _check_category(body.category)
    doc = Product(**body.model_dump()).model_dump(by_alias=True, exclude={"id"})
    try:
        res = await get_db().products.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(409, "Another product already uses this web address (slug). Change the slug.")
    await invalidate_catalog()
    return _product_out(await get_db().products.find_one({"_id": res.inserted_id}))


@router.put("/products/{product_id}")
async def update_product(product_id: str, body: ProductBase):
    await _check_category(body.category)
    oid = _oid(product_id)
    try:
        res = await get_db().products.update_one(
            {"_id": oid}, {"$set": {**body.model_dump(), "updated_at": utcnow()}})
    except DuplicateKeyError:
        raise HTTPException(409, "Another product already uses this web address (slug). Change the slug.")
    if not res.matched_count:
        raise HTTPException(404, "Product not found")
    await invalidate_catalog()
    return _product_out(await get_db().products.find_one({"_id": oid}))


class StockIn(BaseModel):
    stock: int = Field(ge=0, le=1_000_000)
    is_active: bool | None = None


@router.patch("/products/{product_id}/stock")
async def set_stock(product_id: str, body: StockIn):
    """Quick stock update (and optionally show/hide) without re-saving the whole product."""
    changes: dict = {"stock": body.stock, "updated_at": utcnow()}
    if body.is_active is not None:
        changes["is_active"] = body.is_active
    oid = _oid(product_id)
    res = await get_db().products.update_one({"_id": oid}, {"$set": changes})
    if not res.matched_count:
        raise HTTPException(404, "Product not found")
    await invalidate_catalog()
    return _product_out(await get_db().products.find_one({"_id": oid}))


class AddStockIn(BaseModel):
    amount: int = Field(ge=1, le=1_000_000)


@router.post("/products/{product_id}/stock/add")
async def add_stock(product_id: str, body: AddStockIn):
    """Add newly received units to the current stock (atomic, safe even if an order lands at the same time)."""
    oid = _oid(product_id)
    doc = await get_db().products.find_one_and_update(
        {"_id": oid}, {"$inc": {"stock": body.amount}, "$set": {"updated_at": utcnow()}}, return_document=True)
    if not doc:
        raise HTTPException(404, "Product not found")
    await invalidate_catalog()
    return _product_out(doc)


@router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    res = await get_db().products.delete_one({"_id": _oid(product_id)})
    if not res.deleted_count:
        raise HTTPException(404, "Product not found")
    await invalidate_catalog()   # past orders keep their own copy of name/price, so history is safe
    return {"ok": True}


# ── Price list (per category: one rate per kg → every size's price) ─────────
class RateIn(BaseModel):
    rate_per_kg: int | None = Field(default=None, gt=0, le=1_000_000)   # None = back to manual prices


@router.put("/price-lines/{category}/rate")
async def set_rate(category: str, body: RateIn):
    """Set the per-kg rate for every size in a category; each size's price is recalculated."""
    db = get_db()
    docs = await db.products.find({"category": category}).to_list(200)
    if not docs:
        raise HTTPException(404, "No products in this category")
    for d in docs:
        changes: dict = {"rate_per_kg": body.rate_per_kg, "updated_at": utcnow()}
        if body.rate_per_kg:
            changes["price"] = price_for(body.rate_per_kg, d["weight_grams"])
            changes["original_price"] = None
        await db.products.update_one({"_id": d["_id"]}, {"$set": changes})
    await invalidate_catalog()
    return {"updated": len(docs)}


class SizeIn(BaseModel):
    weight_grams: int = Field(gt=0, le=100_000)


@router.post("/price-lines/{category}/sizes", status_code=201)
async def add_size(category: str, body: SizeIn):
    """Add another weight to a category, copying photos/description from its smallest size."""
    db = get_db()
    tpl = await db.products.find_one({"category": category}, sort=[("weight_grams", 1)])
    if not tpl:
        raise HTTPException(404, "No products in this category")
    slug = f"{category}-{body.weight_grams}g"
    if await db.products.find_one({"slug": slug}, {"_id": 1}):
        raise HTTPException(409, f"{body.weight_grams} g already exists in this category")
    rate = tpl.get("rate_per_kg")
    base = ProductBase.model_validate({
        "slug": slug, "name": tpl["name"], "category": category, "weight_grams": body.weight_grams,
        "price": price_for(rate, body.weight_grams) if rate else tpl["price"],
        "rate_per_kg": rate, "images": tpl.get("images", []),
        "short_description": tpl.get("short_description", ""), "description": tpl.get("description", ""),
        "details": tpl.get("details", {}), "rating": tpl.get("rating", 5.0),
        "stock": 0, "is_active": True, "sort_order": 10 + body.weight_grams // 10,
    })
    res = await db.products.insert_one(Product(**base.model_dump()).model_dump(by_alias=True, exclude={"id"}))
    await invalidate_catalog()
    return _product_out(await db.products.find_one({"_id": res.inserted_id}))


# ── Image upload ────────────────────────────────────────────────
def _sniff(head: bytes) -> str | None:
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


MAX_SIDE = 2000          # px; bigger photos are shrunk (faster pages)
MAX_PIXELS = 40_000_000  # refuse absurd dimensions ("decompression bombs")


def _clean_image(data: bytes, ext: str) -> bytes:
    """Fully decode the image, fix phone rotation, shrink if huge, and re-save it.
    Re-saving drops hidden metadata (EXIF incl. GPS location of the phone) and anything
    smuggled after the picture data."""
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    try:
        with Image.open(io.BytesIO(data)) as probe:
            probe.verify()
        img = Image.open(io.BytesIO(data))
        if img.width * img.height > MAX_PIXELS:
            raise ValueError("Image is too large (too many pixels)")
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError):
        raise ValueError("This file is not a valid image")
    if img.width < 50 or img.height < 50:
        raise ValueError("Image is too small (at least 50 × 50 pixels)")
    img = ImageOps.exif_transpose(img)
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    out = io.BytesIO()
    if ext == "jpg":
        img.convert("RGB").save(out, "JPEG", quality=85, optimize=True, progressive=True)
    elif ext == "png":
        img.save(out, "PNG", optimize=True)
    else:
        img.save(out, "WEBP", quality=85)
    return out.getvalue()


@router.post("/uploads", status_code=201, dependencies=[Depends(rate_limit("admin_upload", 60, 600))])
async def upload_image(file: UploadFile):
    """Accepts JPEG / PNG / WebP up to 5 MB. The type is checked from the file bytes, not the name."""
    data = await file.read(MAX_IMAGE + 1)
    if len(data) > MAX_IMAGE:
        raise HTTPException(413, "Image must be 5 MB or smaller")
    ext = _sniff(data[:16])
    if not ext:
        raise HTTPException(415, "Only JPEG, PNG or WebP images are allowed")
    try:
        clean = await asyncio.to_thread(_clean_image, data, ext)
    except ValueError as e:
        raise HTTPException(415, str(e))
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(12)}.{ext}"
    (UPLOAD_DIR / name).write_bytes(clean)
    return {"url": f"/uploads/{name}"}


# ── Contact messages ────────────────────────────────────────────
def _msg(d: dict) -> dict:
    return {"id": str(d["_id"]), "name": d["name"], "email": d["email"], "phone": d.get("phone", ""),
            "subject": d.get("subject", ""), "message": d["message"], "is_read": d.get("is_read", False),
            "created_at": d["created_at"]}


@router.get("/messages")
async def list_messages():
    cur = get_db().contact_messages.find().sort("created_at", -1).limit(200)
    return [_msg(d) async for d in cur]


class ReadIn(BaseModel):
    is_read: bool = True


@router.patch("/messages/{message_id}")
async def mark_message(message_id: str, body: ReadIn):
    res = await get_db().contact_messages.update_one({"_id": _oid(message_id)}, {"$set": {"is_read": body.is_read}})
    if not res.matched_count:
        raise HTTPException(404, "Message not found")
    return {"ok": True}


@router.delete("/messages/{message_id}")
async def delete_message(message_id: str):
    res = await get_db().contact_messages.delete_one({"_id": _oid(message_id)})
    if not res.deleted_count:
        raise HTTPException(404, "Message not found")
    return {"ok": True}


# ── Store settings ──────────────────────────────────────────────
@router.get("/settings")
async def get_settings_():
    doc = await get_db().settings.find_one({"_id": "store"}) or {}
    doc.pop("_id", None)
    return StoreSettings.model_validate(doc).model_dump(mode="json")


@router.put("/settings")
async def put_settings(body: StoreSettings):
    data = body.model_dump()
    data["announcement"] = [a.strip() for a in data["announcement"] if a.strip()][:6]
    data["updated_at"] = utcnow()
    await get_db().settings.update_one({"_id": "store"}, {"$set": data}, upsert=True)
    await invalidate_catalog()
    return await get_settings_()
