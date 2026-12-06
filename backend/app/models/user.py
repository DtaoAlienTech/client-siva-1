from datetime import datetime

from pydantic import Field

from app.models.common import MongoModel, utcnow


class User(MongoModel):
    """A customer account (phone OTP and/or Google)."""

    phone: str | None = None          # 10-digit Indian mobile
    email: str | None = None
    name: str = ""
    google_sub: str | None = None
    password_hash: str | None = None     # never sent to the browser
    email_verified: bool = False
    created_at: datetime = Field(default_factory=utcnow)
    last_login_at: datetime | None = None

    def public(self) -> dict:
        return {
            "id": self.id, "name": self.name, "phone": self.phone,
            "email": self.email, "email_verified": self.email_verified,
            "has_google": bool(self.google_sub),
        }
