"""Email transport (SMTP). Content lives in email_templates.py, triggers in notify.py."""
import asyncio
import logging
import smtplib
import ssl
from email.headerregistry import Address
from email.message import EmailMessage

from app.core.config import get_settings

log = logging.getLogger("email")


class EmailError(Exception):
    pass


def _build(to: str, subject: str, text: str, html: str) -> EmailMessage:
    s = get_settings()
    msg = EmailMessage()
    msg["Subject"] = subject
    sender = s.mail_username or "no-reply@localhost"
    user, _, domain = sender.partition("@")
    msg["From"] = Address(display_name=s.mail_sender_name, username=user, domain=domain or "localhost")
    msg["To"] = to
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    return msg


def _send_smtp(msg: EmailMessage) -> None:
    s = get_settings()
    ctx = ssl.create_default_context()
    # 465 = implicit SSL (Hostinger), 587 = STARTTLS, anything else = plain (local test inbox)
    if s.mail_port == 465:
        smtp: smtplib.SMTP = smtplib.SMTP_SSL(s.mail_host, s.mail_port, timeout=20, context=ctx)
    else:
        smtp = smtplib.SMTP(s.mail_host, s.mail_port, timeout=20)
    with smtp:
        if s.mail_port == 587:
            smtp.starttls(context=ctx)
        if s.mail_username and s.mail_password:
            smtp.login(s.mail_username, s.mail_password)
        smtp.send_message(msg)


async def send_email(to: str, subject: str, text: str, html: str) -> None:
    """Raises EmailError on failure. In console mode (no SMTP configured) logs instead of sending."""
    s = get_settings()
    if not s.mail_enabled:
        if s.is_production:
            raise EmailError("Email is not configured (MAIL_HOST / MAIL_PASSWORD)")
        log.warning("EMAIL (console mode — not sent) to=%s subject=%r", to, subject)
        return
    msg = _build(to, subject, text, html)
    try:
        await asyncio.to_thread(_send_smtp, msg)
    except (OSError, smtplib.SMTPException) as e:
        raise EmailError(str(e)) from e
    log.info("Email sent to=%s subject=%r", to, subject)
