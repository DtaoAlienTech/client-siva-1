"""Turn Pydantic's technical validation messages into plain English for customers and admins."""
import re

from fastapi import Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# field name → message used when its format/pattern check fails
FORMAT_HINTS = {
    "phone": "Enter a valid 10-digit mobile number",
    "pincode": "Enter a valid 6-digit pincode",
    "otp": "Enter the 6-digit code",
    "slug": "Use only lowercase letters, numbers and hyphens (e.g. pure-camphor-100g)",
    "email": "Enter a valid email address",
    "contact_email": "Enter a valid email address",
    "product_id": "Invalid product",
}


def _friendly(err: dict) -> str:
    t, ctx, field = err.get("type", ""), err.get("ctx") or {}, str((err.get("loc") or [""])[-1])
    msg = err.get("msg", "")
    if t == "missing":
        return "This field is required"
    if t == "string_too_short":
        n = ctx.get("min_length", 1)
        return "This field is required" if n <= 1 else f"Must be at least {n} characters"
    if t == "string_too_long":
        return f"Must be {ctx.get('max_length')} characters or less"
    if t == "string_pattern_mismatch" or field in ("email", "contact_email") and t == "value_error":
        return FORMAT_HINTS.get(field, "Invalid format")
    if t in ("int_parsing", "int_type", "int_from_float"):
        return "Enter a whole number"
    if t in ("float_parsing", "float_type"):
        return "Enter a number"
    if t == "greater_than":
        return f"Must be more than {ctx.get('gt')}"
    if t == "greater_than_equal":
        return f"Must be {ctx.get('ge')} or more"
    if t == "less_than_equal":
        return f"Must be {ctx.get('le'):,} or less" if isinstance(ctx.get("le"), int) else f"Must be {ctx.get('le')} or less"
    if t == "enum" or t == "literal_error":
        return "Choose one of the allowed options"
    if t in ("too_long",):
        return f"Too many items (max {ctx.get('max_length')})"
    if t in ("datetime_parsing", "datetime_from_date_parsing", "date_parsing"):
        return "Enter a valid date"
    if t == "json_invalid" or t == "model_attributes_type" or t == "dict_type":
        return "Invalid request"
    if t == "string_type":
        return "Enter text"
    if t == "bool_parsing" or t == "bool_type":
        return "Must be yes or no"
    # our own ValueErrors ("Value error, Please enter a valid name") are already friendly
    return re.sub(r"^(Value error|Assertion failed), ", "", msg)


async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    errors = []
    for e in exc.errors():
        e = dict(e)
        e["msg"] = _friendly(e)
        e.pop("input", None)          # never echo submitted values (passwords!) back
        e.pop("url", None)
        if isinstance(e.get("ctx"), dict):
            e["ctx"] = {k: str(v) for k, v in e["ctx"].items()}
        errors.append(e)
    return JSONResponse(status_code=422, content=jsonable_encoder({"detail": errors}))
