import re
from datetime import datetime, timezone
from typing import Annotated, Any

from bson import ObjectId
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _to_str_id(v: Any) -> str:
    return str(v) if isinstance(v, ObjectId) else v


# MongoDB _id exposed to the API as a plain string "id"
PyObjectId = Annotated[str, BeforeValidator(_to_str_id)]


class MongoModel(BaseModel):
    """Base for documents read from MongoDB (maps _id -> id)."""

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: PyObjectId | None = Field(default=None, alias="_id")


# Passwords are taken exactly as typed (never trimmed).
RawStr = Annotated[str, StringConstraints(strip_whitespace=False)]


class InModel(BaseModel):
    """Base for anything a person types: surrounding spaces are removed BEFORE length checks,
    so "   " never passes as a name."""

    model_config = ConfigDict(str_strip_whitespace=True)


_LETTER = re.compile(r"[^\W\d_]")
_PHONE_PART = re.compile(r"^(?:\+?91[\s-]?)?([6-9]\d{4})[\s-]?(\d{5})$")


def clean_name(v: str) -> str:
    """Collapse inner spaces; a name must contain at least one letter."""
    v = " ".join(v.split())
    if len(v) < 2 or not _LETTER.search(v):
        raise ValueError("Please enter a valid name")
    return v


def clean_indian_mobile(v: str) -> str:
    """Accepts 9876543210, +91 98765 43210, 98765-43210 → '9876543210'."""
    m = _PHONE_PART.match(v.strip())
    if not m:
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return m.group(1) + m.group(2)
