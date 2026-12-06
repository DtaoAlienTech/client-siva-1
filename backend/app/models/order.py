from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.common import InModel, clean_name, MongoModel, utcnow


class OrderStatus(StrEnum):
    PENDING_PAYMENT = "pending_payment"   # placed; payment gateway added later
    CONFIRMED = "confirmed"
    PACKED = "packed"
    SHIPPED = "shipped"
    OUT_FOR_DELIVERY = "out_for_delivery"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class PaymentStatus(StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"


class OrderItem(BaseModel):
    """Snapshot of the product at order time (prices never change afterwards)."""

    product_id: str
    slug: str
    name: str
    weight_grams: int
    variant_label: str = ""
    image: str = ""
    unit_price: int
    quantity: int = Field(gt=0, le=50)
    line_total: int


class Customer(InModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")   # Indian mobile, 10 digits
    email: EmailStr | None = None

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return clean_name(v)


class GeoPoint(InModel):
    """Exact delivery pin chosen on the map. Bounds roughly cover India."""

    lat: float = Field(ge=6.0, le=37.5)
    lng: float = Field(ge=68.0, le=97.5)
    accuracy_m: float | None = Field(default=None, ge=0, le=100_000)
    place_id: str = Field(default="", max_length=300)
    formatted_address: str = Field(default="", max_length=400)


class ShippingAddress(InModel):
    line1: str = Field(min_length=3, max_length=200)
    line2: str = Field(default="", max_length=200)
    landmark: str = Field(default="", max_length=120)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    pincode: str = Field(pattern=r"^[1-9]\d{5}$")
    location: GeoPoint | None = None   # exact pin; required for new orders (see ShippingAddressIn)


class ShippingAddressIn(ShippingAddress):
    """Checkout input: new orders MUST carry the map pin. Stored orders may lack it (older orders)."""

    location: GeoPoint


class Payment(BaseModel):
    method: str = "pending"           # "razorpay" / "cod" later
    status: PaymentStatus = PaymentStatus.PENDING
    provider_order_id: str | None = None
    provider_payment_id: str | None = None


class Tracking(InModel):
    """Courier details, filled by the admin (or Shiprocket webhook later)."""

    courier: str = Field(default="", max_length=80)
    tracking_number: str = Field(default="", max_length=80)
    tracking_url: str = Field(default="", max_length=500)
    expected_delivery: datetime | None = None

    @field_validator("tracking_url")
    @classmethod
    def _http_only(cls, v: str) -> str:
        if v and not v.startswith(("http://", "https://")):
            raise ValueError("Tracking link must start with http:// or https://")
        return v


class StatusChange(BaseModel):
    status: OrderStatus
    at: datetime = Field(default_factory=utcnow)
    note: str = ""


class Order(MongoModel):
    order_number: str                 # human friendly: SGK-100001
    user_id: str
    items: list[OrderItem]
    subtotal: int
    shipping_fee: int
    total: int
    customer: Customer
    shipping_address: ShippingAddress
    notes: str = Field(default="", max_length=500)
    status: OrderStatus = OrderStatus.PENDING_PAYMENT
    payment: Payment = Field(default_factory=Payment)
    tracking: Tracking = Field(default_factory=Tracking)
    status_history: list[StatusChange] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
