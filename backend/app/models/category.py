from datetime import datetime

from pydantic import BaseModel, Field

from app.models.common import InModel, MongoModel, utcnow


class CategoryBase(InModel):
    slug: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=300)
    image: str = Field(default="", max_length=200)
    sort_order: int = Field(default=0, ge=-100_000, le=100_000)
    is_active: bool = True


class Category(CategoryBase, MongoModel):
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
