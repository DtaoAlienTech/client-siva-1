import logging

import httpx

from app.core.config import get_settings

log = logging.getLogger("sms")


class SmsError(Exception):
    pass


async def send_otp(phone: str, code: str) -> None:
    s = get_settings()
    if s.sms_provider == "msg91":
        # MSG91 OTP API (https://docs.msg91.com) — needs auth key + DLT-approved template
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                r = await client.post(
                    "https://control.msg91.com/api/v5/otp",
                    params={"template_id": s.msg91_template_id, "mobile": f"91{phone}",
                            "authkey": s.msg91_auth_key, "otp": code},
                )
            if r.status_code != 200 or r.json().get("type") != "success":
                raise SmsError(f"MSG91 rejected the request: {r.text[:200]}")
        except httpx.HTTPError as e:
            raise SmsError(str(e)) from e
        return

    if s.is_production:
        raise SmsError("No SMS provider configured")
    log.warning("DEV OTP for %s is %s (not sent — SMS_PROVIDER=console)", phone, code)
