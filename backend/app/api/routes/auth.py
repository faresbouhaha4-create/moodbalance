from fastapi import APIRouter, Depends, status

from app.api.deps import DB, Auth
from app.core.config import get_settings
from app.core.rate_limit import RateLimit
from app.schemas.auth import (
    ChangePasswordIn,
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RefreshIn,
    RegisterIn,
    ResetPasswordIn,
    TokenPair,
    VerifyEmailIn,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(RateLimit("auth"))])


@router.post("/register", response_model=TokenPair, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, db: DB):
    """Create an account. Requires the `terms` and `wellbeing_data_processing` consents.
    A verification code is emailed right away."""
    user, tokens = auth_service.register(db, data)
    auth_service.send_verification_code(db, user)
    return tokens


@router.post("/login", response_model=TokenPair)
def login(data: LoginIn, db: DB):
    return auth_service.login(db, data.email, data.password, data.device_name)


@router.post("/refresh", response_model=TokenPair)
def refresh(data: RefreshIn, db: DB):
    """Exchange a refresh token for a new pair. Refresh tokens are single-use (rotation)."""
    return auth_service.refresh(db, data.refresh_token)


@router.post("/logout", response_model=MessageOut)
def logout(auth: Auth, db: DB):
    auth_service.revoke_session(db, auth.user.id, auth.session_id)
    return MessageOut(detail="Déconnecté")


@router.post("/logout-all", response_model=MessageOut)
def logout_all(auth: Auth, db: DB):
    auth_service.revoke_all_sessions(db, auth.user.id)
    return MessageOut(detail="Toutes les sessions ont été fermées")


@router.post("/forgot-password", response_model=MessageOut)
def forgot_password(data: ForgotPasswordIn, db: DB):
    """Always returns the same answer, whether the email exists or not."""
    token = auth_service.forgot_password(db, data.email)
    settings = get_settings()
    if token and settings.environment == "development" and not settings.smtp_host:
        # Development convenience only: printed to the developer console, never in a response.
        print(f"[dev] password reset token for {data.email}: {token}")  # noqa: T201
    return MessageOut(detail="Si un compte existe pour cet email, un message de réinitialisation a été envoyé.")


@router.post("/reset-password", response_model=MessageOut)
def reset_password(data: ResetPasswordIn, db: DB):
    auth_service.reset_password(db, data.token, data.new_password)
    return MessageOut(detail="Mot de passe mis à jour. Tu peux te reconnecter.")


@router.post("/change-password", response_model=MessageOut)
def change_password(data: ChangePasswordIn, auth: Auth, db: DB):
    auth_service.change_password(db, auth.user, data.current_password, data.new_password, auth.session_id)
    return MessageOut(detail="Mot de passe modifié. Les autres appareils ont été déconnectés.")


@router.post("/verify-email/request", response_model=MessageOut)
def request_email_verification(auth: Auth, db: DB):
    """Email a new 6-digit code (valid 30 min, 5 attempts). Previous codes are invalidated."""
    code = auth_service.send_verification_code(db, auth.user)
    settings = get_settings()
    if code and settings.environment == "development" and not settings.smtp_host:
        print(f"[dev] email verification code: {code}")  # noqa: T201
    return MessageOut(detail="Un code a été envoyé à ton adresse email.")


@router.post("/verify-email/confirm", response_model=MessageOut)
def confirm_email_verification(data: VerifyEmailIn, auth: Auth, db: DB):
    auth_service.confirm_email(db, auth.user, data.code)
    return MessageOut(detail="Adresse email vérifiée. Merci !")
