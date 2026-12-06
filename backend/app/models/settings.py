from datetime import datetime

from pydantic import EmailStr, Field, field_validator

from app.models.common import InModel, clean_indian_mobile, utcnow


class StoreSettings(InModel):
    """Single document editable from the admin panel."""

    # Browse-only by default: the site shows products and stock; carts/checkout are off until enabled.
    ordering_enabled: bool = False
    free_shipping_threshold: int = Field(default=499, ge=0, le=10_000_000)
    shipping_fee: int = Field(default=49, ge=0, le=100_000)
    announcement: list[str] = Field(
        default_factory=lambda: [
            "Pure • Divine • Natural",
            "Pure devotion, delivered.",
            "Free shipping on orders ₹499+",
        ]
    )
    contact_email: EmailStr = "hello@karpuram.in"
    proprietor: str = Field(default="Molathati Sravan", max_length=80)
    contact_phone: str = Field(default="7702876627, 9493156627", max_length=80)    # comma separated
    address: str = Field(default="22-8-176/3C, Upadyaya Nagar, Near Manasa Sarovar, Opposite Mobile Tower, Tirupati – 517501", max_length=300)
    contact_whatsapp: str = Field(default="", max_length=20)
    social_facebook: str = Field(default="", max_length=200)
    social_instagram: str = Field(default="", max_length=200)
    social_youtube: str = Field(default="", max_length=200)
    updated_at: datetime = Field(default_factory=utcnow)

    @field_validator("announcement")
    @classmethod
    def _announcement(cls, v: list[str]) -> list[str]:
        v = [" ".join(a.split()) for a in v if a and a.strip()]
        if len(v) > 6:
            raise ValueError("At most 6 announcement messages")
        if any(len(a) > 120 for a in v):
            raise ValueError("Each announcement message must be 120 characters or less")
        return v

    @field_validator("contact_phone")
    @classmethod
    def _phones(cls, v: str) -> str:
        parts = [p for p in (x.strip() for x in v.replace("\n", ",").split(",")) if p]
        if len(parts) > 4:
            raise ValueError("At most 4 phone numbers")
        return ", ".join(clean_indian_mobile(p) for p in parts)

    @field_validator("social_facebook", "social_instagram", "social_youtube")
    @classmethod
    def _social(cls, v: str) -> str:
        if v and not v.lower().startswith("https://"):
            raise ValueError("Paste the full link starting with https://")
        return v

    @field_validator("contact_whatsapp")
    @classmethod
    def _whatsapp(cls, v: str) -> str:
        if not v:
            return ""
        digits = "".join(ch for ch in v if ch.isdigit())
        if len(digits) == 10 and digits[0] in "6789":
            digits = "91" + digits          # assume India when no country code
        if not (11 <= len(digits) <= 15):
            raise ValueError("Enter the WhatsApp number with country code, e.g. 919876543210")
        return digits
