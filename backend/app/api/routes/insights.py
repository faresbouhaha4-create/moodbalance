from datetime import date, timedelta

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.api.deps import DB, CurrentUser
from app.repositories.tracking import ReportExportRepository
from app.schemas.content import ReportExportOut, ReportRequest
from app.services.analytics_service import AnalyticsService
from app.services.dashboard_service import build_dashboard
from app.services.report_service import build_report

router = APIRouter(tags=["insights"])


@router.get("/dashboard")
def dashboard(user: CurrentUser, db: DB) -> dict:
    """Everything the Home screen needs, in one call."""
    return build_dashboard(db, user)


@router.get("/analytics/overview")
def analytics_overview(
    user: CurrentUser,
    db: DB,
    days: int = Query(default=30, ge=7, le=365),
    start: date | None = None,
    end: date | None = None,
) -> dict:
    """Daily/weekly series, summary and cautious insights over a period."""
    svc = AnalyticsService(db, user)
    if start and end:
        if end < start or (end - start).days > 365:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Période invalide")
    else:
        start, end = svc.default_range(days)
    return svc.overview(start, end)


@router.post("/reports/pdf", response_class=Response)
def generate_report(data: ReportRequest, user: CurrentUser, db: DB):
    """Generate a PDF summary chosen by the user. It is returned to the user only —
    never stored, never sent to anyone."""
    pdf = build_report(db, user, data)
    filename = f"moodbalance-{data.start:%Y%m%d}-{data.end:%Y%m%d}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/reports/history", response_model=list[ReportExportOut])
def report_history(user: CurrentUser, db: DB):
    repo = ReportExportRepository(db, user.id)
    return repo.all(repo.recent())


@router.get("/reports/default-period")
def default_period(user: CurrentUser, db: DB) -> dict:
    start, end = AnalyticsService(db, user).default_range(30)
    return {
        "start": start.isoformat(),
        "end": end.isoformat(),
        "suggested_start_90": (end - timedelta(days=89)).isoformat(),
    }
