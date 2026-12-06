from redis.asyncio import Redis

from app.core.config import get_settings

_redis: Redis | None = None


async def connect_redis() -> None:
    global _redis
    _redis = Redis.from_url(get_settings().redis_url, decode_responses=True)
    await _redis.ping()


async def close_redis() -> None:
    if _redis is not None:
        await _redis.aclose()


def get_redis() -> Redis:
    if _redis is None:
        raise RuntimeError("Redis is not connected")
    return _redis
