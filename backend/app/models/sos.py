"""SOS: trusted people, their consent, help requests and per-recipient notification status.

Principles (docs/SOS.md):
- An alert is only ever sent because the user explicitly asked for it. Nothing here is
  triggered by mood data, sleep, journal content or any algorithm.
- A recipient is alerted only after accepting their role through a link sent to the very
  channel being verified. They never get access to the user's account or data.
- Statuses never overstate: "sent to provider" is not "delivered", "delivered" is not "read".
"""

import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, EncryptedText, Timestamps, UUIDPk


class TrustedContact(UUIDPk, Timestamps, Base):
    __tablename__ = "trusted_contacts"
    __table_args__ = (
        CheckConstraint("kind IN ('person','professional')", name="kind_valid"),
        CheckConstraint("consent_status IN ('pending','accepted','declined','revoked')", name="consent_status_valid"),
        Index("ix_trusted_contacts_user_priority", "user_id", "priority"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), default="person", nullable=False)
    # Identity and coordinates are encrypted at rest
    name: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    relationship_label: Mapped[str | None] = mapped_column(EncryptedText)  # "sœur", "ami", "psychiatre"…
    phone: Mapped[str | None] = mapped_column(EncryptedText)
    email: Mapped[str | None] = mapped_column(EncryptedText)
    channels: Mapped[list] = mapped_column(JSON, default=list, nullable=False)  # ["sms", "email"]
    priority: Mapped[int] = mapped_column(SmallInteger, default=1, nullable=False)  # 1 = first
    # False: only notified when the earlier-priority people could not be reached (manual "next" step)
    notify_simultaneously: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    consent_status: Mapped[str] = mapped_column(String(16), default="pending", nullable=False)
    consent_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    consent_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    consent_channel: Mapped[str | None] = mapped_column(String(16))
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Channels proven to reach the person (they opened the consent link received there)
    verified_channels: Mapped[list] = mapped_column(JSON, default=list, nullable=False)


class SosAlert(UUIDPk, Timestamps, Base):
    __tablename__ = "sos_alerts"
    __table_args__ = (
        CheckConstraint(
            "situation IN ('self_harm_fear','suicidal_thoughts','may_act','immediate_danger','contact_trusted')",
            name="situation_valid",
        ),
        Index("ix_sos_alerts_user_created", "user_id", "created_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    situation: Mapped[str] = mapped_column(String(32), nullable=False)
    include_professional: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Optional, explicit per alert; encrypted; purged with the alert history
    location: Mapped[str | None] = mapped_column(EncryptedText)
    personal_message: Mapped[str | None] = mapped_column(EncryptedText)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    notifications: Mapped[list["SosNotification"]] = relationship(
        back_populates="alert",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
        order_by="SosNotification.created_at",
    )


class SosNotification(UUIDPk, Timestamps, Base):
    __tablename__ = "sos_notifications"
    __table_args__ = (
        CheckConstraint(
            "status IN ('created','sending','sent','delivered','failed','acknowledged')", name="status_valid"
        ),
        CheckConstraint("channel IN ('sms','email')", name="channel_valid"),
    )

    alert_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sos_alerts.id", ondelete="CASCADE"), index=True, nullable=False
    )
    contact_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("trusted_contacts.id", ondelete="SET NULL"), index=True
    )
    recipient_label: Mapped[str] = mapped_column(EncryptedText, nullable=False)  # snapshot of the name
    recipient_kind: Mapped[str] = mapped_column(String(16), nullable=False)
    channel: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(String(16), default="created", nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    provider_message_id: Mapped[str | None] = mapped_column(String(128), index=True)
    error: Mapped[str | None] = mapped_column(String(300))
    ack_token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status_history: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    alert: Mapped[SosAlert] = relationship(back_populates="notifications")
