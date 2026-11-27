"""Application settings, loaded from environment variables (12-factor)."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "MoodBalance API"
    environment: Literal["development", "test", "staging", "production"] = "development"
    debug: bool = False

    database_url: str = "postgresql+psycopg://moodbalance:moodbalance@localhost:5432/moodbalance"

    # Security
    secret_key: str = Field(default="change-me-in-development-only-0123456789abcdef", min_length=32)
    # Fernet key (urlsafe base64, 32 bytes) used to encrypt journal & notes at rest.
    data_encryption_key: str = ""
    access_token_ttl_minutes: int = 15
    refresh_token_ttl_days: int = 30
    password_reset_ttl_minutes: int = 30
    jwt_algorithm: str = "HS256"

    cors_origins: list[str] = ["http://localhost:8081", "http://localhost:19006"]

    # Rate limiting (requests per window, per client IP + route group)
    rate_limit_auth_per_minute: int = 10
    rate_limit_default_per_minute: int = 120
    redis_url: str | None = None

    # Email (password reset). If smtp_host is empty, emails are not sent.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "MoodBalance <no-reply@moodbalance.app>"
    password_reset_url: str = "moodbalance://reset-password"  # noqa: S105 - URL, not a secret

    sentry_dsn: str | None = None

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str) and not v.startswith("["):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @property
    def is_production(self) -> bool:
        return self.environment in ("staging", "production")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.is_production:
        if settings.secret_key.startswith("change-me"):
            raise RuntimeError("SECRET_KEY must be set in staging/production")
        if not settings.data_encryption_key:
            raise RuntimeError("DATA_ENCRYPTION_KEY must be set in staging/production")
    return settings
