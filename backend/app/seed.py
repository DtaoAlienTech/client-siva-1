"""
Initial data, taken from the approved HTML prototype (design-reference/).

Runs at startup but only ONCE per SEED_VERSION, so admin edits/deletes are
never overwritten by a container restart. Bump SEED_VERSION only to add new
seed data (existing slugs are left untouched).
"""
import logging

from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import hash_password
from app.models.admin import AdminUser
from app.models.category import Category
from app.models.common import utcnow
from app.models.product import Product, ProductDetails
from app.models.settings import StoreSettings

log = logging.getLogger("seed")

SEED_VERSION = 1

CATEGORIES = [
    Category(slug="pure-camphor", name="Pure camphor",
             description="Nature's purest offering for your daily rituals.",
             image="/images/jar-green.jpg", sort_order=1),
    Category(slug="camphor-tablets", name="Camphor tablets",
             description="Perfectly formed for a peaceful daily puja.",
             image="/images/jar-maroon.jpg", sort_order=2),
    Category(slug="camphor-flakes", name="Camphor flakes",
             description="A little fragrance. A beautiful sense of calm.",
             image="/images/jar-gold.jpg", sort_order=3),
]

_SHELF_LIFE = "24 months from manufacturing date"

_LINES = {
    "pure-camphor": dict(
        image="/images/jar-green.jpg",
        short="Our signature pure camphor — crafted from 100% natural ingredients. "
              "Perfect for daily puja, meditation, and purifying your space. "
              "Burns clean with a divine fragrance that lingers.",
        long="Our Pure Camphor is crafted the traditional way — sourced from the finest "
             "natural ingredients and processed with care to preserve its sacred essence.",
        details=ProductDetails(
            ingredients="100% pure camphor crystals", shelf_life=_SHELF_LIFE,
            usage="Place in puja lamp, use in aarti, or burn as incense for purification"),
    ),
    "camphor-tablets": dict(
        image="/images/jar-maroon.jpg",
        short="Perfectly formed camphor tablets for a peaceful daily puja. "
              "Uniform size, clean burn and a pure, divine fragrance.",
        long="Our Camphor Tablets are pressed from pure camphor into uniform tablets, "
             "so every aarti burns evenly and cleanly.",
        details=ProductDetails(
            ingredients="100% pure camphor", shelf_life=_SHELF_LIFE,
            usage="Light one tablet in the aarti plate or puja lamp"),
    ),
    "camphor-flakes": dict(
        image="/images/jar-gold.jpg",
        short="Delicate camphor flakes that fill your home with a gentle, calming fragrance. "
              "A little fragrance. A beautiful sense of calm.",
        long="Our Camphor Flakes release their natural fragrance quickly, making them ideal "
             "for freshening rooms, wardrobes and meditation spaces.",
        details=ProductDetails(
            ingredients="100% pure camphor flakes", shelf_life=_SHELF_LIFE,
            usage="Burn a pinch for fragrance, or place in a bowl to freshen a room"),
    ),
}


def _product(category: str, name: str, grams: int, variant: str, tag: str,
             price: int, mrp: int, order: int, featured: bool = False,
             bestseller: bool = False, reviews: int = 0) -> Product:
    line = _LINES[category]
    return Product(
        slug=f"{category}-{grams}g",
        name=name, category=category, weight_grams=grams, variant_label=variant, tag=tag,
        price=price, original_price=mrp, images=[line["image"]],
        short_description=line["short"], description=line["long"], details=line["details"],
        rating=5.0, review_count=reviews, stock=100,
        is_featured=featured, is_bestseller=bestseller, sort_order=order,
    )


# Exactly the 6 cards from the prototype product grid
PRODUCTS = [
    _product("pure-camphor",    "Pure camphor",    100, "Original",       "Bestseller",       149, 199, 1, True, True, 142),
    _product("camphor-tablets", "Camphor tablets", 100, "Daily puja",     "Daily Ritual",     179, 229, 2, True),
    _product("camphor-flakes",  "Camphor flakes",  100, "Home fragrance", "Naturally Pure",   169, 219, 3),
    _product("pure-camphor",    "Pure camphor",    500, "Family pack",    "More to Love",     649, 799, 4),
    _product("camphor-tablets", "Camphor tablets", 500, "Family pack",    "Family Favourite", 629, 779, 5),
    _product("camphor-flakes",  "Camphor flakes",  500, "Value pack",     "Value Pack",       659, 819, 6),
]


def _doc(model) -> dict:
    return model.model_dump(by_alias=True, exclude={"id"}, exclude_none=True)


async def _ensure_admin() -> None:
    """Create the admin from .env if it doesn't exist. Never resets an existing password."""
    s = get_settings()
    db = get_db()
    email = s.admin_email.lower()
    admin = AdminUser(email=email, password_hash=hash_password(s.admin_password))
    res = await db.admin_users.update_one(
        {"email": email}, {"$setOnInsert": _doc(admin)}, upsert=True
    )
    if res.upserted_id:
        log.info("Admin user created: %s", email)


async def run_seed() -> None:
    db = get_db()
    await _ensure_admin()

    meta = await db.meta.find_one({"_id": "seed"}) or {}
    if meta.get("version", 0) >= SEED_VERSION:
        log.info("Seed v%s already applied — skipping", meta.get("version"))
        return

    for c in CATEGORIES:
        await db.categories.update_one({"slug": c.slug}, {"$setOnInsert": _doc(c)}, upsert=True)
    for p in PRODUCTS:
        await db.products.update_one({"slug": p.slug}, {"$setOnInsert": _doc(p)}, upsert=True)

    await db.settings.update_one(
        {"_id": "store"}, {"$setOnInsert": StoreSettings().model_dump()}, upsert=True
    )
    # Order numbers start at SGK-100001
    await db.counters.update_one({"_id": "order_number"}, {"$setOnInsert": {"seq": 100000}}, upsert=True)

    await db.meta.update_one(
        {"_id": "seed"}, {"$set": {"version": SEED_VERSION, "applied_at": utcnow()}}, upsert=True
    )
    log.info("Seed v%s applied: %d categories, %d products", SEED_VERSION, len(CATEGORIES), len(PRODUCTS))
