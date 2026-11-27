from pydantic import BaseModel, ConfigDict, Field

from app.schemas.tracking import UTCDateTime

FIELD = Field(default=None, max_length=4000)


class SupportPlanIn(BaseModel):
    warning_signs: str | None = FIELD
    helpful_actions: str | None = FIELD
    trusted_contacts: str | None = FIELD
    care_agreements: str | None = FIELD
    reminders_to_self: str | None = FIELD
    safe_places: str | None = FIELD
    alert_message: str | None = Field(default=None, max_length=500)


class SupportPlanOut(SupportPlanIn):
    model_config = ConfigDict(from_attributes=True)
    exists: bool = True
    updated_at: UTCDateTime | None = None


EMPTY_PLAN = SupportPlanOut(exists=False)
