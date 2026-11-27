"""Seed commands.

python -m app.seed content            # exercises + articles (idempotent, all environments)
python -m app.seed admin EMAIL        # promote an existing user to admin
python -m app.seed demo               # demo account with sample data (development ONLY)
"""

import math
import random
import sys
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content.library import EXERCISES, RESOURCES
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import EducationalResource, User, WellnessExercise


def seed_content(db: Session) -> None:
    production = get_settings().is_production
    for data in EXERCISES:
        if not db.scalar(select(WellnessExercise.id).where(WellnessExercise.slug == data["slug"])):
            db.add(WellnessExercise(**data))
    for data in RESOURCES:
        if not db.scalar(select(EducationalResource.id).where(EducationalResource.slug == data["slug"])):
            # Unreviewed drafts are never auto-published in staging/production.
            db.add(EducationalResource(**data, review_status="pending_review", is_published=not production))
    db.commit()


def promote_admin(db: Session, email: str) -> None:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if not user:
        raise SystemExit(f"No user with email {email}")
    user.is_admin = True
    db.commit()


def seed_demo(db: Session) -> None:
    if get_settings().environment != "development":
        raise SystemExit("Demo data is only allowed in the development environment.")
    from app.schemas.auth import ConsentIn, RegisterIn
    from app.schemas.tracking import JournalEntryCreate, MoodEntryCreate, SleepRecordCreate
    from app.services.auth_service import register
    from app.services.tracking_service import JournalService, MoodService, SleepService

    email = "demo@example.com"
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user, _ = register(
            db,
            RegisterIn(
                email=email,
                password="DemoPassword1",  # noqa: S106 - development-only demo account
                display_name="Alex",
                timezone="Africa/Tunis",
                consents=[
                    ConsentIn(consent_type="terms", granted=True),
                    ConsentIn(consent_type="wellbeing_data_processing", granted=True),
                ],
            ),
        )
    rng = random.Random(42)
    now = datetime.now(UTC)
    mood, sleep, journal = MoodService(db, user), SleepService(db, user), JournalService(db, user)
    for d in range(28, 0, -1):
        wake = (now - timedelta(days=d)).replace(hour=6, minute=30) + timedelta(minutes=rng.randint(-40, 60))
        hours = rng.uniform(5.2, 8.6)
        sleep.create(
            SleepRecordCreate(
                bedtime=wake - timedelta(hours=hours),
                wake_time=wake,
                quality=rng.randint(2, 5),
                awakenings=rng.randint(0, 3),
            )
        )
        base = 5 + 2.5 * math.sin(d / 4)
        for h in (9, 19):
            mood.create(
                MoodEntryCreate(
                    recorded_at=wake.replace(hour=h),
                    mood=max(0, min(10, round(base + rng.uniform(-1, 1)))),
                    energy=max(0, min(10, round(base + (hours - 7) + rng.uniform(-1, 1)))),
                    stress=rng.randint(2, 8),
                    irritability=rng.randint(1, 6),
                    factors=rng.sample(["Travail", "Famille", "Sport", "Sorties", "Écrans"], 2),
                )
            )
        if d % 4 == 0:
            journal.create(
                JournalEntryCreate(content="Entrée de démonstration.", tags=["démo"], entry_date=wake.date())
            )
    print(f"Demo user ready: {email} / DemoPassword1")  # noqa: T201


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "content"
    with SessionLocal() as session:
        if cmd == "content":
            seed_content(session)
        elif cmd == "admin":
            promote_admin(session, sys.argv[2])
        elif cmd == "demo":
            seed_content(session)
            seed_demo(session)
        else:
            raise SystemExit(__doc__)
