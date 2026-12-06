"""Admin login. Separate cookie + Redis namespace from customers; stricter limits."""
import asyncio
import hashlib
import secrets

from bson import ObjectId
from fastapi import HTTPException, Request, Response, status

from app.core.cache import get_redis
from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import hash_password, verify_password
from app.models.admin import AdminUser
from app.models.common import utcnow

COOKIE = "sg_admin"
TTL = 60 * 60 * 12                 # 12 hours
MAX_FAILS, LOCK_SECONDS = 5, 900
_DUMMY = hash_password("not-a-real-password")


def _key(token: str) -> str:
    return "adminsess:" + hashlib.sha256(token.encode()).hexdigest()


async def login(email: str, password: str, response: Response) -> AdminUser:
    r = get_redis()
    email = email.strip().lower()
    fail_key = f"adminfail:{email}"
    if int(await r.get(fail_key) or 0) >= MAX_FAILS:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts. Try again in 15 minutes.")
    doc = await get_db().admin_users.find_one({"email": email})
    valid = await asyncio.to_thread(verify_password, password, (doc or {}).get("password_hash") or _DUMMY)
    if not doc or not doc.get("is_active", True) or not valid:
        if await r.incr(fail_key) == 1:
            await r.expire(fail_key, LOCK_SECONDS)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    await r.delete(fail_key)
    await get_db().admin_users.update_one({"_id": doc["_id"]}, {"$set": {"last_login_at": utcnow()}})

    token = secrets.token_urlsafe(32)
    await r.set(_key(token), str(doc["_id"]), ex=TTL)
    response.set_cookie(COOKIE, token, max_age=TTL, httponly=True, samesite="strict",
                        secure=get_settings().is_production, path=get_settings().cookie_path)
    return AdminUser.model_validate(doc)


async def logout(request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE)
    if token:
        await get_redis().delete(_key(token))
    response.delete_cookie(COOKIE, path=get_settings().cookie_path)


async def current_admin(request: Request) -> AdminUser | None:
    token = request.cookies.get(COOKIE)
    if not token or len(token) > 80:
        return None
    admin_id = await get_redis().get(_key(token))
    if not admin_id or not ObjectId.is_valid(admin_id):
        return None
    doc = await get_db().admin_users.find_one({"_id": ObjectId(admin_id)})
    return AdminUser.model_validate(doc) if doc and doc.get("is_active", True) else None


async def require_admin(request: Request) -> AdminUser:
    admin = await current_admin(request)
    if admin is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Admin login required.")
    return admin
