"""Personal support plan: written by the user, ideally with their clinician.

Every free-text field is encrypted at rest. The plan is never analysed, scored or
used to infer anything: it is shown back to its owner, and exported only on request.
"""

import uuid

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, EncryptedText, Timestamps, UUIDPk


class SupportPlan(UUIDPk, Timestamps, Base):
    __tablename__ = "support_plans"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    # Personal early signs the person has learned to notice (their own words)
    warning_signs: Mapped[str | None] = mapped_column(EncryptedText)
    # What helps: routines, activities, places, things to do or avoid
    helpful_actions: Mapped[str | None] = mapped_column(EncryptedText)
    # Trusted people and how to reach them (entered by the user)
    trusted_contacts: Mapped[str | None] = mapped_column(EncryptedText)
    # What was agreed with the healthcare professional (who to call, when)
    care_agreements: Mapped[str | None] = mapped_column(EncryptedText)
    # Words the person wants to read in a hard moment
    reminders_to_self: Mapped[str | None] = mapped_column(EncryptedText)
    # Places where support can be found (a friend's home, a café, the clinic…)
    safe_places: Mapped[str | None] = mapped_column(EncryptedText)
    # Pre-written message added to an SOS alert, only when the user sends one
    alert_message: Mapped[str | None] = mapped_column(EncryptedText)
