from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    site_url: str = "http://localhost"
    base_path: str = ""          # e.g. "/shiva" when served at dtaoofficial.com/shiva

    mongo_url: str
    mongo_db: str = "shivaganesh"
    redis_url: str

    admin_email: str
    admin_password: str
    jwt_secret: str

    # Customer login
    google_client_id: str = ""
    # Outgoing email (SMTP). Empty password → console mode (nothing is sent).
    mail_host: str = ""
    mail_port: int = 465
    mail_username: str = ""
    mail_password: str = ""
    mail_sender_name: str = "Shiva Ganesh Karpuram"
    phone_otp_enabled: bool = False        # off until an SMS provider (MSG91) is set up
    sms_provider: str = "console"          # "console" (dev: OTP printed in log) | "msg91"
    msg91_auth_key: str = ""
    msg91_template_id: str = ""

    @property
    def mail_enabled(self) -> bool:
        """SMTP is used when a host is set and credentials are complete (or none are needed, e.g. a local test inbox)."""
        return bool(self.mail_host) and (bool(self.mail_password) or not self.mail_username)

    @property
    def cookie_path(self) -> str:
        """Cookies stay inside our sub-path, so other apps on the same domain never see them."""
        return self.base_path.rstrip("/") or "/"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
