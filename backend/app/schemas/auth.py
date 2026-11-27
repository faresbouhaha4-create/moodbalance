import uuid
from datetime import datetime
from zoneinfo import available_timezones

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

CONSENT_VERSION = "2026-11"
REQUIRED_CONSENTS = ("terms", "wellbeing_data_processing")


def _check_password(v: str) -> str:
    if len(v) < 10:
        raise ValueError("Le mot de passe doit contenir au moins 10 caractères")
    if v.lower() == v or v.upper() == v or not any(c.isdigit() for c in v):
        raise ValueError("Utilise des majuscules, des minuscules et au moins un chiffre")
    return v


class ConsentIn(BaseModel):
    consent_type: str = Field(pattern=r"^[a-z_]{3,64}$")
    granted: bool


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)
    display_name: str = Field(min_length=1, max_length=80)
    timezone: str = "UTC"
    locale: str = Field(default="fr", max_length=16)
    consents: list[ConsentIn]
    device_name: str | None = Field(default=None, max_length=120)

    _pw = field_validator("password")(_check_password)

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str) -> str:
        if v not in available_timezones() and v != "UTC":
            raise ValueError("Fuseau horaire inconnu")
        return v

    @field_validator("display_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Le prénom ne peut pas être vide")
        return v


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)
    device_name: str | None = Field(default=None, max_length=120)


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=20, max_length=200)


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"  # noqa: S105 - OAuth token type
    access_token_expires_at: datetime


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    new_password: str = Field(max_length=128)

    _pw = field_validator("new_password")(_check_password)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(max_length=128)

    _pw = field_validator("new_password")(_check_password)


class DeleteAccountIn(BaseModel):
    password: str = Field(max_length=128)


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    device_name: str | None
    created_at: datetime
    last_used_at: datetime | None
    expires_at: datetime
    current: bool = False


class MessageOut(BaseModel):
    detail: str


class VerifyEmailIn(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")
