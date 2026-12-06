from pymongo import ASCENDING, DESCENDING, IndexModel, TEXT

from app.core.db import get_db


async def ensure_indexes() -> None:
    db = get_db()

    await db.categories.create_indexes([
        IndexModel([("slug", ASCENDING)], unique=True),
        IndexModel([("is_active", ASCENDING), ("sort_order", ASCENDING)]),
    ])

    await db.products.create_indexes([
        IndexModel([("slug", ASCENDING)], unique=True),
        IndexModel([("category", ASCENDING), ("is_active", ASCENDING), ("sort_order", ASCENDING)]),
        IndexModel([("is_featured", ASCENDING), ("is_active", ASCENDING), ("sort_order", ASCENDING)]),
        IndexModel(
            [("name", TEXT), ("tag", TEXT), ("variant_label", TEXT), ("short_description", TEXT)],
            name="product_search",
            weights={"name": 10, "tag": 5, "variant_label": 3, "short_description": 1},
        ),
    ])

    await db.orders.create_indexes([
        IndexModel([("order_number", ASCENDING)], unique=True),
        IndexModel([("created_at", DESCENDING)]),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)]),
        IndexModel([("customer.phone", ASCENDING)]),
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)]),
    ])

    # unique only when the field is a real string (users may have phone OR google)
    def _unique_str(field: str) -> IndexModel:
        return IndexModel([(field, ASCENDING)], unique=True,
                          partialFilterExpression={field: {"$type": "string"}})

    await db.users.create_indexes([_unique_str("phone"), _unique_str("email"), _unique_str("google_sub")])

    await db.contact_messages.create_indexes([
        IndexModel([("is_read", ASCENDING), ("created_at", DESCENDING)]),
    ])

    await db.admin_users.create_indexes([
        IndexModel([("email", ASCENDING)], unique=True),
    ])
