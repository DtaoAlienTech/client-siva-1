"""Fire-and-forget emails: the customer's request never waits for (or fails because of) SMTP."""
import asyncio
import logging
from collections.abc import Awaitable

from bson import ObjectId

from app.core.db import get_db
from app.models.order import Order, OrderStatus
from app.models.user import User
from app.services import email_templates as tpl
from app.services.email import EmailError, send_email

log = logging.getLogger("notify")
_tasks: set[asyncio.Task] = set()      # keep references so tasks aren't garbage-collected mid-send


def _fire(coro: Awaitable[None]) -> None:
    task = asyncio.ensure_future(coro)
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def _send(to: str | None, mail: tpl.Mail, what: str) -> None:
    if not to:
        return
    try:
        await send_email(to, mail.subject, mail.text, mail.html)
    except EmailError as e:
        log.error("Could not send %s email to %s: %s", what, to, e)
    except Exception:
        log.exception("Unexpected error sending %s email to %s", what, to)


def welcome(user: User) -> None:
    if user.email:
        _fire(_send(user.email, tpl.welcome(user.name), "welcome"))


async def _order_recipient(order: Order) -> str | None:
    if order.customer.email:
        return order.customer.email
    user = await get_db().users.find_one({"_id": ObjectId(order.user_id)}, {"email": 1}) if ObjectId.is_valid(order.user_id) else None
    return (user or {}).get("email")


async def _send_order(order: Order, status: OrderStatus) -> None:
    await _send(await _order_recipient(order), tpl.order_update(order, status), f"order-{status.value}")


def order_event(order: Order, status: OrderStatus) -> None:
    """Email the customer for this order stage (placed / confirmed / packed / shipped / …)."""
    _fire(_send_order(order, status))
