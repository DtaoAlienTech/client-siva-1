"""
Catalog cache. Every cached key embeds a version number; bumping the version
(any admin change, or stock change after an order) invalidates everything at once.
"""
import json
from collections.abc import Awaitable, Callable
from typing import Any

from app.core.cache import get_redis

VERSION_KEY = "catalog:version"
TTL_SECONDS = 300


async def _version() -> str:
    return await get_redis().get(VERSION_KEY) or "0"


async def cached(name: str, loader: Callable[[], Awaitable[Any]]) -> Any:
    r = get_redis()
    key = f"cache:v{await _version()}:{name}"
    hit = await r.get(key)
    if hit is not None:
        return json.loads(hit)
    value = await loader()
    await r.set(key, json.dumps(value, default=str), ex=TTL_SECONDS)
    return value


async def invalidate_catalog() -> None:
    await get_redis().incr(VERSION_KEY)
