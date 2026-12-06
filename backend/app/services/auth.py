"""
Customer auth.
  • Phone OTP: 6-digit code, HMAC-hashed in Redis, 5 min TTL, 5 tries, 30s resend cooldown.
  • Google: ID token verified against Google's keys + our client id.
  • Session: random token in an HttpOnly cookie; only its SHA-256 is stored in Redis,
    so a Redis leak can't be replayed as a login.
"""
import asyncio
import hashlib
import hmac
import logging
import secrets

from bson import ObjectId
from fastapi import HTTPException, Request, Response, status
from pymongo import ReturnDocument

from app.core.cache import get_redis
from app.core.config import get_settings
from app.core.db import get_db
from app.models.common import utcnow
from app.models.user import User
from app.services import email as email_svc
from app.services import email_templates as tpl
from app.services import sms
from app.core.security import hash_password, verify_password
from pymongo.errors import DuplicateKeyError

log = logging.getLogger("auth")

SESSION_COOKIE = "sg_session"
SESSION_TTL = 60 * 60 * 24 * 30
OTP_TTL = 300
OTP_MAX_ATTEMPTS = 5
OTP_COOLDOWN = 30
OTP_MAX_PER_HOUR = 5


def _err(code: int, msg: str) -> HTTPException:
    return HTTPException(code, msg)


# ── OTP ─────────────────────────────────────────────────────────────
def _otp_hash(phone: str, code: str) -> str:
    key = get_settings().jwt_secret.encode()
    return hmac.new(key, f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


async def request_otp(phone: str) -> str | None:
    """Returns the code ONLY in development with the console provider (so we can test)."""
    r = get_redis()
    if not await r.set(f"otpcool:{phone}", 1, nx=True, ex=OTP_COOLDOWN):
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, f"Please wait {OTP_COOLDOWN} seconds before requesting another OTP.")
    sent = await r.incr(f"otpcount:{phone}")
    if sent == 1:
        await r.expire(f"otpcount:{phone}", 3600)
    if sent > OTP_MAX_PER_HOUR:
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, "Too many OTP requests for this number. Try again in an hour.")

    code = f"{secrets.randbelow(1_000_000):06d}"
    key = f"otp:{phone}"
    await r.hset(key, mapping={"h": _otp_hash(phone, code), "a": 0})
    await r.expire(key, OTP_TTL)
    try:
        await sms.send_otp(phone, code)
    except sms.SmsError:
        log.exception("OTP SMS failed for %s", phone)
        await r.delete(key, f"otpcool:{phone}")
        raise _err(status.HTTP_503_SERVICE_UNAVAILABLE, "Could not send the OTP right now. Please try again shortly.")

    s = get_settings()
    return code if (not s.is_production and s.sms_provider == "console") else None


async def verify_otp(phone: str, code: str) -> None:
    r = get_redis()
    key = f"otp:{phone}"
    data = await r.hgetall(key)
    if not data:
        raise _err(status.HTTP_400_BAD_REQUEST, "This OTP has expired. Please request a new one.")
    attempts = await r.hincrby(key, "a", 1)
    if attempts > OTP_MAX_ATTEMPTS:
        await r.delete(key)
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong attempts. Please request a new OTP.")
    if not hmac.compare_digest(data["h"], _otp_hash(phone, code)):
        left = OTP_MAX_ATTEMPTS - attempts
        raise _err(status.HTTP_400_BAD_REQUEST, f"Incorrect OTP. {left} attempt{'s' if left != 1 else ''} left.")
    await r.delete(key)          # one-time use


# ── Users ───────────────────────────────────────────────────────────
async def user_by_phone(phone: str) -> User:
    doc = await get_db().users.find_one_and_update(
        {"phone": phone},
        {"$setOnInsert": {"name": "", "created_at": utcnow()}, "$set": {"last_login_at": utcnow()}},
        upsert=True, return_document=ReturnDocument.AFTER,
    )
    return User.model_validate(doc)


def _verify_google_sync(credential: str) -> dict:
    from google.auth.transport import requests as greq
    from google.oauth2 import id_token

    return id_token.verify_oauth2_token(credential, greq.Request(), get_settings().google_client_id)


async def user_by_google(credential: str) -> User:
    if not get_settings().google_client_id:
        raise _err(status.HTTP_503_SERVICE_UNAVAILABLE, "Google login is not configured yet.")
    try:
        info = await asyncio.to_thread(_verify_google_sync, credential)
    except ValueError:
        raise _err(status.HTTP_401_UNAUTHORIZED, "Google sign-in failed. Please try again.")
    if not info.get("email_verified"):
        raise _err(status.HTTP_401_UNAUTHORIZED, "Your Google email is not verified.")

    sub, email = info["sub"], info["email"].lower()
    db = get_db()
    now = utcnow()
    # 1) known Google account  2) same verified email  3) brand new
    doc = await db.users.find_one_and_update(
        {"google_sub": sub}, {"$set": {"last_login_at": now}}, return_document=ReturnDocument.AFTER)
    if not doc:
        doc = await db.users.find_one_and_update(
            {"email": email}, {"$set": {"google_sub": sub, "last_login_at": now}},
            return_document=ReturnDocument.AFTER)
    if not doc:
        new = {"google_sub": sub, "email": email, "name": info.get("name", "")[:80],
               "created_at": now, "last_login_at": now}
        res = await db.users.insert_one(new)
        doc = {**new, "_id": res.inserted_id}
    return User.model_validate(doc)


# ── Sessions ────────────────────────────────────────────────────────
def _sess_key(token: str) -> str:
    return "session:" + hashlib.sha256(token.encode()).hexdigest()


async def start_session(response: Response, user: User) -> None:
    token = secrets.token_urlsafe(32)
    await get_redis().set(_sess_key(token), user.id, ex=SESSION_TTL)
    response.set_cookie(
        SESSION_COOKIE, token, max_age=SESSION_TTL, httponly=True, samesite="lax",
        secure=get_settings().is_production, path=get_settings().cookie_path,
    )


async def end_session(request: Request, response: Response) -> None:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await get_redis().delete(_sess_key(token))
    response.delete_cookie(SESSION_COOKIE, path=get_settings().cookie_path)


async def current_user(request: Request) -> User | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token or len(token) > 80:
        return None
    user_id = await get_redis().get(_sess_key(token))
    if not user_id or not ObjectId.is_valid(user_id):
        return None
    doc = await get_db().users.find_one({"_id": ObjectId(user_id)})
    return User.model_validate(doc) if doc else None


async def require_user(request: Request) -> User:
    user = await current_user(request)
    if user is None:
        raise _err(status.HTTP_401_UNAUTHORIZED, "Please log in to continue.")
    return user


# ── Email + password accounts ───────────────────────────────────────
SIGNUP_TTL = 600                  # pending sign-up lives 10 minutes
SIGNUP_MAX_PER_HOUR = 5
LOGIN_MAX_FAILS = 5
LOGIN_LOCK_SECONDS = 900
_DUMMY_HASH = hash_password("not-a-real-password")   # so unknown emails cost the same time as wrong passwords


def _email_otp_hash(email: str, code: str) -> str:
    key = get_settings().jwt_secret.encode()
    return hmac.new(key, f"signup:{email}:{code}".encode(), hashlib.sha256).hexdigest()


async def _issue_signup_code(email: str, name: str) -> str | None:
    """New code for a pending sign-up (cooldown + hourly cap), then email it."""
    r = get_redis()
    if not await r.set(f"signupcool:{email}", 1, nx=True, ex=OTP_COOLDOWN):
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, f"Please wait {OTP_COOLDOWN} seconds before requesting another code.")
    sent = await r.incr(f"signupcount:{email}")
    if sent == 1:
        await r.expire(f"signupcount:{email}", 3600)
    if sent > SIGNUP_MAX_PER_HOUR:
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, "Too many codes requested for this email. Try again in an hour.")

    code = f"{secrets.randbelow(1_000_000):06d}"
    key = f"signup:{email}"
    await r.hset(key, mapping={"h": _email_otp_hash(email, code), "a": 0})
    await r.expire(key, SIGNUP_TTL)
    try:
        mail = tpl.verification_code(name, code)
        await email_svc.send_email(email, mail.subject, mail.text, mail.html)
    except email_svc.EmailError:
        log.exception("Verification email failed for %s", email)
        await r.delete(f"signupcool:{email}")
        raise _err(status.HTTP_503_SERVICE_UNAVAILABLE, "Could not send the verification email right now. Please try again shortly.")
    s = get_settings()
    return code if (not s.is_production and not s.mail_enabled) else None


async def start_signup(name: str, email: str, password: str) -> str | None:
    if await get_db().users.find_one({"email": email}, {"_id": 1}):
        raise _err(status.HTTP_409_CONFLICT, "An account with this email already exists. Please log in.")
    pw_hash = await asyncio.to_thread(hash_password, password)
    r = get_redis()
    key = f"signup:{email}"
    await r.hset(key, mapping={"name": name, "ph": pw_hash})       # code fields are added below
    await r.expire(key, SIGNUP_TTL)
    try:
        return await _issue_signup_code(email, name)
    except HTTPException:
        # a brand-new attempt that was refused must not leave a pending record behind
        if not await r.hexists(key, "h"):
            await r.delete(key)
        raise


async def resend_signup(email: str) -> str | None:
    data = await get_redis().hgetall(f"signup:{email}")
    if not data:
        raise _err(status.HTTP_400_BAD_REQUEST, "This sign-up has expired. Please start again.")
    return await _issue_signup_code(email, data.get("name", ""))


async def verify_signup(email: str, code: str) -> User:
    r = get_redis()
    key = f"signup:{email}"
    data = await r.hgetall(key)
    if not data or "h" not in data:
        raise _err(status.HTTP_400_BAD_REQUEST, "This code has expired. Please request a new one.")
    attempts = await r.hincrby(key, "a", 1)
    if attempts > OTP_MAX_ATTEMPTS:
        await r.delete(key)
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong attempts. Please sign up again.")
    if not hmac.compare_digest(data["h"], _email_otp_hash(email, code)):
        left = OTP_MAX_ATTEMPTS - attempts
        raise _err(status.HTTP_400_BAD_REQUEST, f"Incorrect code. {left} attempt{'s' if left != 1 else ''} left.")

    now = utcnow()
    doc = {"email": email, "name": data["name"], "password_hash": data["ph"],
           "email_verified": True, "created_at": now, "last_login_at": now}
    try:
        res = await get_db().users.insert_one(doc)
    except DuplicateKeyError:
        await r.delete(key)
        raise _err(status.HTTP_409_CONFLICT, "An account with this email already exists. Please log in.")
    await r.delete(key)
    return User.model_validate({**doc, "_id": res.inserted_id})


async def login_with_password(email: str, password: str) -> User:
    r = get_redis()
    fail_key = f"loginfail:{email}"
    if int(await r.get(fail_key) or 0) >= LOGIN_MAX_FAILS:
        raise _err(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts. Please try again in 15 minutes.")
    doc = await get_db().users.find_one({"email": email})
    stored = (doc or {}).get("password_hash") or _DUMMY_HASH
    valid = await asyncio.to_thread(verify_password, password, stored)
    if not doc or not doc.get("password_hash") or not valid:
        n = await r.incr(fail_key)
        if n == 1:
            await r.expire(fail_key, LOGIN_LOCK_SECONDS)
        raise _err(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    await r.delete(fail_key)
    await get_db().users.update_one({"_id": doc["_id"]}, {"$set": {"last_login_at": utcnow()}})
    return User.model_validate(doc)
