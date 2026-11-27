"""Health report PDF generation (reportlab). The PDF is built in memory, streamed
to the user and never stored or transmitted to anyone else."""

import io
from collections import Counter
from datetime import date

from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.models import ReportExport, User
from app.repositories.tracking import MoodRepository, SleepRepository
from app.schemas.content import ReportRequest
from app.services.analytics_service import AnalyticsService

NIGHT = colors.HexColor("#1E2340")
LAVENDER = colors.HexColor("#8B7FD1")
MIST = colors.HexColor("#F1EFF8")
SAGE = colors.HexColor("#6FA79A")

DISCLAIMER = (
    "Ce document est un résumé établi à partir des données que la personne a elle-même saisies "
    "dans MoodBalance. Il ne constitue ni un diagnostic, ni un avis médical. Les observations "
    "statistiques décrivent des co-occurrences et non des relations de cause à effet."
)


def _styles():
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle("t", parent=base["Title"], textColor=NIGHT, fontSize=20, spaceAfter=6),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], textColor=NIGHT, spaceBefore=12),
        "body": ParagraphStyle("b", parent=base["BodyText"], fontSize=10, leading=14),
        "small": ParagraphStyle("s", parent=base["BodyText"], fontSize=8, textColor=colors.grey, leading=11),
    }


def _line_chart(points: list[tuple[int, float]], label: str, color, y_max: float) -> Drawing:
    d = Drawing(16 * cm, 4.5 * cm)
    lp = LinePlot()
    lp.x, lp.y, lp.width, lp.height = 30, 20, 14.5 * cm, 3.5 * cm
    lp.data = [points]
    lp.lines[0].strokeColor = color
    lp.lines[0].strokeWidth = 1.6
    lp.yValueAxis.valueMin, lp.yValueAxis.valueMax = 0, y_max
    lp.xValueAxis.visible = False
    d.add(lp)
    d.add(String(30, 4.2 * cm, label, fontSize=8, fillColor=colors.grey))
    return d


def _table(rows: list[list[str]]) -> Table:
    t = Table(rows, hAlign="LEFT")
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), MIST),
                ("TEXTCOLOR", (0, 0), (-1, 0), NIGHT),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D9D6E8")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#FAF9FD")]),
            ]
        )
    )
    return t


def _fmt(v) -> str:
    return "—" if v is None else f"{v}"


def build_report(db: Session, user: User, req: ReportRequest) -> bytes:
    s = _styles()
    analytics = AnalyticsService(db, user)
    overview = analytics.overview(req.start, req.end)
    daily = [d for d in overview["daily"]]
    hidden = set(overview["hidden_metrics"])
    story: list = [
        Paragraph("Résumé de suivi — MoodBalance", s["title"]),
        Paragraph(f"{user.display_name} · Période du {req.start:%d/%m/%Y} au {req.end:%d/%m/%Y}", s["body"]),
        Spacer(1, 4),
        Paragraph(DISCLAIMER, s["small"]),
    ]
    summary = overview["summary"]

    if "mood" in req.sections and "mood" not in hidden:
        story.append(Paragraph("Évolution de l'humeur", s["h2"]))
        pts = [(i, d["mood"]) for i, d in enumerate(daily) if d.get("mood") is not None]
        if len(pts) >= 2:
            story.append(_line_chart(pts, "Humeur moyenne par jour (0–10)", LAVENDER, 10))
        rows = [["Indicateur", "Moyenne", "Min", "Max", "Variabilité"]]
        for key, label in (
            ("mood", "Humeur"),
            ("energy", "Énergie"),
            ("irritability", "Irritabilité"),
            ("stress", "Stress"),
            ("anxiety", "Anxiété"),
            ("agitation", "Agitation"),
            ("motivation", "Motivation"),
            ("activity", "Activité"),
            ("impulsivity", "Impulsivité"),
        ):
            if key in summary:
                m = summary[key]
                rows.append([label, _fmt(m["average"]), _fmt(m["min"]), _fmt(m["max"]), _fmt(m["variability"])])
        story.append(
            Paragraph(
                f"Jours avec au moins une observation : {summary['days_with_mood']} / {summary['days_in_period']}",
                s["body"],
            )
        )
        story.append(_table(rows))

    if "sleep" in req.sections and "sleep" not in hidden:
        story.append(Paragraph("Historique du sommeil", s["h2"]))
        pts = [(i, d["sleep_minutes"] / 60) for i, d in enumerate(daily) if d.get("sleep_minutes")]
        if len(pts) >= 2:
            story.append(_line_chart(pts, "Durée de sommeil (heures)", SAGE, 12))
        repo = SleepRepository(db, user.id)
        records = sorted(repo.all(repo.in_range(req.start, req.end)), key=lambda r: r.sleep_date)
        rows = [["Nuit du", "Durée", "Qualité (1–5)", "Réveils"]]
        for r in records[-31:]:
            h, m = divmod(r.duration_minutes, 60)
            rows.append([f"{r.sleep_date:%d/%m}", f"{h} h {m:02d}", _fmt(r.quality), str(r.awakenings)])
        if len(rows) > 1:
            story.append(_table(rows))
        else:
            story.append(Paragraph("Aucune nuit enregistrée sur la période.", s["body"]))

    if "trends" in req.sections:
        story.append(Paragraph("Tendances observées", s["h2"]))
        for ins in overview["insights"]:
            story.append(Paragraph(f"<b>{ins['title']}</b> — {ins['text']}", s["body"]))
            if ins.get("caution"):
                story.append(Paragraph(ins["caution"], s["small"]))
            story.append(Spacer(1, 4))

    moods = MoodRepository(db, user.id)
    entries = moods.all(moods.in_range(req.start, req.end))

    if "factors" in req.sections and entries:
        story.append(Paragraph("Facteurs et émotions notés", s["h2"]))
        factors = Counter(f for e in entries for f in e.factors).most_common(10)
        emotions = Counter(em.name for e in entries for em in e.emotions).most_common(10)
        rows = [["Facteurs fréquents", "Émotions fréquentes"]]
        for i in range(max(len(factors), len(emotions))):
            f = f"{factors[i][0]} ({factors[i][1]})" if i < len(factors) else ""
            em = f"{emotions[i][0]} ({emotions[i][1]})" if i < len(emotions) else ""
            rows.append([f, em])
        story.append(_table(rows))

    if "entries_summary" in req.sections:
        story.append(Paragraph("Résumé des observations", s["h2"]))
        rows = [["Date", "Humeur", "Énergie", "Stress", "Irrit."] + (["Note"] if req.include_notes else [])]
        for e in sorted(entries, key=lambda e: e.recorded_at)[-60:]:
            row = [f"{e.local_date:%d/%m}", str(e.mood), _fmt(e.energy), _fmt(e.stress), _fmt(e.irritability)]
            if req.include_notes:
                row.append(Paragraph((e.note or "")[:300], s["small"]))
            rows.append(row)
        story.append(_table(rows) if len(rows) > 1 else Paragraph("Aucune observation sur la période.", s["body"]))

    story += [
        Spacer(1, 12),
        Paragraph(f"Généré le {date.today():%d/%m/%Y} à la demande de l'utilisateur·rice.", s["small"]),
    ]

    buf = io.BytesIO()
    SimpleDocTemplate(
        buf, pagesize=A4, title="Résumé MoodBalance", leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm
    ).build(story)
    pdf = buf.getvalue()

    db.add(
        ReportExport(
            user_id=user.id,
            period_start=req.start,
            period_end=req.end,
            sections=list(req.sections),
            file_size_bytes=len(pdf),
        )
    )
    db.commit()
    return pdf
