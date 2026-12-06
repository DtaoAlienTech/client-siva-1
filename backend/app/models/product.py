from datetime import datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.common import InModel, MongoModel, utcnow


def price_for(rate_per_kg: int, grams: int) -> int:
    """Whole-rupee price for `grams` at `rate_per_kg` (rounded half up, never below ₹1)."""
    return max(1, (rate_per_kg * grams + 500) // 1000)


class ProductDetails(InModel):
    ingredients: str = Field(default="", max_length=300)
    shelf_life: str = Field(default="", max_length=120)
    usage: str = Field(default="", max_length=500)


class ProductBase(InModel):
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str = Field(min_length=2, max_length=120)          # "Pure camphor"
    category: str = Field(min_length=2, max_length=80)       # category slug
    weight_grams: int = Field(gt=0, le=100_000)
    variant_label: str = Field(default="", max_length=60)    # "Original", "Family pack"
    tag: str = Field(default="", max_length=40)              # badge: "Bestseller"

    # When set, the price is calculated automatically: rate per kg x weight (admin edits the rate once).
    rate_per_kg: int | None = Field(default=None, gt=0, le=1_000_000)
    price: int = Field(gt=0, le=10_000_000, description="Selling price in INR (whole rupees)")
    original_price: int | None = Field(default=None, gt=0, le=10_000_000, description="MRP shown struck-through")

    images: list[str] = Field(default_factory=list)
    short_description: str = Field(default="", max_length=300)
    description: str = Field(default="", max_length=5000)
    details: ProductDetails = Field(default_factory=ProductDetails)

    rating: float = Field(default=5.0, ge=0, le=5)
    review_count: int = Field(default=0, ge=0, le=10_000_000)

    stock: int = Field(default=0, ge=0, le=1_000_000)
    is_featured: bool = False      # gold-bordered highlight card (.pc.featured)
    is_bestseller: bool = False
    is_active: bool = True         # hidden from the store when False
    sort_order: int = Field(default=0, ge=-100_000, le=100_000)

    # SEO overrides (fall back to name/short_description when empty)
    meta_title: str = Field(default="", max_length=70)
    meta_description: str = Field(default="", max_length=170)

    @field_validator("images")
    @classmethod
    def _local_images(cls, v: list[str]) -> list[str]:
        if len(v) > 8:
            raise ValueError("At most 8 images")
        for u in v:
            if not u.startswith(("/images/", "/uploads/")) or ".." in u or len(u) > 200:
                raise ValueError("Images must be uploaded through the admin panel")
        return v

    @model_validator(mode="after")
    def _check_prices(self):
        if self.rate_per_kg:
            self.price = price_for(self.rate_per_kg, self.weight_grams)
            self.original_price = None        # a rate-based price list has no separate MRP
        if self.original_price is not None and self.original_price < self.price:
            raise ValueError("MRP must be the same as or more than the selling price")
        return self

    @property
    def discount_percent(self) -> int:
        if not self.original_price or self.original_price <= self.price:
            return 0
        return round((self.original_price - self.price) * 100 / self.original_price)


class Product(ProductBase, MongoModel):
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
