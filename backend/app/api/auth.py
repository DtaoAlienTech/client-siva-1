import re

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, field_validator
from pymongo.errors import DuplicateKeyError

from app.core.config import get_settings
from app.core.db import get_db
from app.core.ratelimit import rate_limit
from app.models.common import utcnow
from app.models.common import InModel, RawStr, clean_name
from app.models.user import User
from app.services import auth as svc
from app.services import notify

router = APIRouter(prefix="/auth", tags=["auth"])


def _normalize_phone(v) -> str:
    digits = re.sub(r"\D", "", str(v))
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return digits


class SignupIn(InModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: RawStr

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return clean_name(v)

    @field_validator("password")
    @classmethod
    def _password(cls, v: str) -> str:
        # bcrypt only reads the first 72 bytes — refuse longer rather than silently truncate
        if len(v.encode()) > 72:
            raise ValueError("Password must be at most 72 characters")
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Password must contain at least one letter and one number")
        return v


class EmailIn(InModel):
    email: EmailStr


class VerifyIn(EmailIn):
    otp: str = Field(pattern=r"^\d{6}$")


class LoginIn(EmailIn):
    password: RawStr = Field(min_length=1, max_length=128)


class GoogleIn(BaseModel):
    credential: str = Field(min_length=20, max_length=4000)


class ProfileIn(InModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return clean_name(v)

    @field_validator("phone", mode="before")
    @classmethod
    def _phone(cls, v):
        return _normalize_phone(v) if v not in (None, "") else None


# ── email + password ────────────────────────────────────────────────
@router.post("/signup", dependencies=[Depends(rate_limit("signup", 10, 600))])
async def signup(body: SignupIn):
    dev_otp = await svc.start_signup(body.name, body.email.lower(), body.password)
    out = {"ok": True, "message": "We have sent a 6-digit code to your email.", "resend_in": svc.OTP_COOLDOWN}
    if dev_otp:
        out["dev_otp"] = dev_otp        # development only (EMAIL_PROVIDER=console)
    return out


@router.post("/signup/resend", dependencies=[Depends(rate_limit("signup_resend", 10, 600))])
async def signup_resend(body: EmailIn):
    dev_otp = await svc.resend_signup(body.email.lower())
    out = {"ok": True, "message": "A new code has been sent.", "resend_in": svc.OTP_COOLDOWN}
    if dev_otp:
        out["dev_otp"] = dev_otp
    return out


@router.post("/signup/verify", dependencies=[Depends(rate_limit("signup_verify", 30, 600))])
async def signup_verify(body: VerifyIn, response: Response):
    user = await svc.verify_signup(body.email.lower(), body.otp)
    await svc.start_session(response, user)
    notify.welcome(user)                 # welcome email
    return user.public()


@router.post("/login", dependencies=[Depends(rate_limit("login", 20, 600))])
async def login(body: LoginIn, response: Response):
    user = await svc.login_with_password(body.email.lower(), body.password)
    await svc.start_session(response, user)
    return user.public()


# ── Google (route kept, UI says "coming soon" until a client id is set up) ──
@router.post("/google", dependencies=[Depends(rate_limit("google", 20, 600))])
async def google_login(body: GoogleIn, response: Response):
    user = await svc.user_by_google(body.credential)
    await svc.start_session(response, user)
    return user.public()


# ── session / profile ───────────────────────────────────────────────
@router.get("/me")
async def me(request: Request):
    user = await svc.current_user(request)
    return {"user": user.public() if user else None}


@router.patch("/me")
async def update_me(body: ProfileIn, user: User = Depends(svc.require_user)):
    update: dict = {"name": " ".join(body.name.split()), "updated_at": utcnow()}
    op: dict = {"$set": update}
    if body.phone:
        update["phone"] = body.phone
    else:
        op["$unset"] = {"phone": ""}
    try:
        await get_db().users.update_one({"_id": ObjectId(user.id)}, op)
    except DuplicateKeyError:
        raise HTTPException(409, "That mobile number is already used by another account.")
    user.name, user.phone = update["name"], body.phone
    return user.public()


@router.post("/logout")
async def logout(request: Request, response: Response):
    await svc.end_session(request, response)
    return {"ok": True}


# ── phone OTP: disabled until an SMS provider exists ────────────────
def _require_otp_enabled() -> None:
    if not get_settings().phone_otp_enabled:
        raise HTTPException(404, "Phone login is not available.")


@router.post("/otp/request", include_in_schema=False)
@router.post("/otp/verify", include_in_schema=False)
async def phone_otp_disabled():
    _require_otp_enabled()
    raise HTTPException(404, "Phone login is not available.")
