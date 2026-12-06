from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings

_client: AsyncMongoClient | None = None


async def connect_mongo() -> None:
    global _client
    settings = get_settings()
    _client = AsyncMongoClient(settings.mongo_url, serverSelectionTimeoutMS=5000)
    await _client.admin.command("ping")


async def close_mongo() -> None:
    if _client is not None:
        await _client.close()


def get_db() -> AsyncDatabase:
    if _client is None:
        raise RuntimeError("MongoDB is not connected")
    return _client[get_settings().mongo_db]
