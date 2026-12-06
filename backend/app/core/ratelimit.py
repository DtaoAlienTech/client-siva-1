import time

from fastapi import HTTPException, Request, status

from app.core.cache import get_redis


def client_ip(request: Request) -> str:
    # uvicorn --proxy-headers already resolves X-Forwarded-For from nginx
    return request.client.host if request.client else "unknown"


def rate_limit(name: str, limit: int, window_seconds: int):
    """FastAPI dependency: fixed-window limit per client IP, stored in Redis."""

    async def _dep(request: Request) -> None:
        window = int(time.time() // window_seconds)
        key = f"rl:{name}:{client_ip(request)}:{window}"
        r = get_redis()
        count = await r.incr(key)
        if count == 1:
            await r.expire(key, window_seconds)
        if count > limit:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Too many requests. Please try again in a little while.",
                headers={"Retry-After": str(window_seconds)},
            )

    return _dep
