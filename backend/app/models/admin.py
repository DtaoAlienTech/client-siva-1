from datetime import datetime

from pydantic import Field

from app.models.common import MongoModel, utcnow


class AdminUser(MongoModel):
    # login identifier only (no mail is sent), so reserved domains like .local are allowed
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)
    name: str = "Admin"
    password_hash: str
    is_active: bool = True
    last_login_at: datetime | None = None
    created_at: datetime = Field(default_factory=utcnow)
