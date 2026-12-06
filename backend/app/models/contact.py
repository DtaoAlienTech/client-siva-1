from datetime import datetime

from pydantic import EmailStr, Field, field_validator

from app.models.common import InModel, MongoModel, clean_indian_mobile, clean_name, utcnow


class ContactMessageIn(InModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    phone: str = Field(default="", max_length=16)
    subject: str = Field(default="", max_length=120)
    message: str = Field(min_length=5, max_length=2000)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return clean_name(v)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return clean_indian_mobile(v) if v else ""


class ContactMessage(ContactMessageIn, MongoModel):
    is_read: bool = False
    created_at: datetime = Field(default_factory=utcnow)
