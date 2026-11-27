from fastapi import APIRouter, Response, status
from sqlalchemy import select

from app.api.deps import DB, CurrentUser
from app.models import SupportPlan
from app.schemas.support import EMPTY_PLAN, SupportPlanIn, SupportPlanOut

router = APIRouter(prefix="/support-plan", tags=["support"])


def _get(db: DB, user) -> SupportPlan | None:
    return db.scalar(select(SupportPlan).where(SupportPlan.user_id == user.id))


@router.get("", response_model=SupportPlanOut)
def get_plan(user: CurrentUser, db: DB):
    """The user's own support plan (encrypted at rest). Empty until they write one."""
    plan = _get(db, user)
    return EMPTY_PLAN if plan is None else plan


@router.put("", response_model=SupportPlanOut)
def save_plan(data: SupportPlanIn, user: CurrentUser, db: DB):
    plan = _get(db, user)
    if plan is None:
        plan = SupportPlan(user_id=user.id)
        db.add(plan)
    for key, value in data.model_dump().items():
        setattr(plan, key, (value or "").strip() or None)
    db.commit()
    db.refresh(plan)
    return plan


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete_plan(user: CurrentUser, db: DB):
    plan = _get(db, user)
    if plan is not None:
        db.delete(plan)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
