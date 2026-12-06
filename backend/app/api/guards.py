from fastapi import HTTPException

from app.services.catalog import get_store_settings


async def require_ordering() -> None:
    """Online ordering can be switched off from the admin panel (browse-only mode)."""
    if not (await get_store_settings()).ordering_enabled:
        raise HTTPException(403, "Online ordering is not available right now. Please contact us to order.")
