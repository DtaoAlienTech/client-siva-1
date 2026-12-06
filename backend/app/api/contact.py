from fastapi import APIRouter, Depends

from app.core.db import get_db
from app.core.ratelimit import rate_limit
from app.models.contact import ContactMessage, ContactMessageIn

router = APIRouter(tags=["contact"])


@router.post("/contact", status_code=201,
             dependencies=[Depends(rate_limit("contact", limit=5, window_seconds=600))])
async def contact(body: ContactMessageIn):
    msg = ContactMessage(**body.model_dump())
    await get_db().contact_messages.insert_one(msg.model_dump(by_alias=True, exclude={"id"}))
    return {"ok": True, "message": "Thank you! We'll get back to you soon."}
