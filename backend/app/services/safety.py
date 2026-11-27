"""Crisis & support orientation.

MoodBalance never invents phone numbers or local services. Country entries live in
`app/content/crisis_resources.json` and MUST be verified by the team (source + date)
before being added. When no verified entry exists for a country, only universal
guidance is returned.
"""

import json
from functools import lru_cache
from pathlib import Path

_FILE = Path(__file__).resolve().parent.parent / "content" / "crisis_resources.json"


@lru_cache
def _load() -> dict:
    return json.loads(_FILE.read_text(encoding="utf-8"))


def countries() -> list[dict]:
    """Countries with verified emergency data, for the country picker (never guessed)."""
    return [
        {"code": code, "name": c["name"], "dial_code": c["dial_code"], "verified_at": c.get("verified_at")}
        for code, c in sorted(_load()["countries"].items(), key=lambda kv: kv[1]["name"])
    ]


def crisis_resources(country: str | None) -> dict:
    data = _load()
    entry = data["countries"].get(country or "", None)
    emergency = sorted(entry["emergency"], key=lambda e: e["priority"]) if entry else []
    source = entry["sources"][0]["url"] if entry and entry.get("sources") else None
    medical = next((e for e in emergency if e.get("medical")), None)
    return {
        "disclaimer": data["disclaimer"],
        "call_notice": data["call_notice"],
        "no_phone_fallback": data["no_phone_fallback"],
        # Never true: MoodBalance has no agreement with any emergency service. The user calls.
        "emergency_services_notified_automatically": False,
        "universal_guidance": data["universal_guidance"],
        "directories": data["directories"],
        "country": country,
        "country_known": entry is not None,
        "country_name": entry["name"] if entry else None,
        "emergency": emergency,
        # The medical emergency line (SAMU…) shown first and largest, when verified
        "medical_emergency": medical,
        "suicide_prevention": entry.get("suicide_prevention", []) if entry else [],
        "listening_services": entry.get("listening_services", []) if entry else [],
        "sources": entry.get("sources", []) if entry else [],
        "note": entry.get("note") if entry else None,
        # Backward-compatible flat list (v1 clients)
        "verified_contacts": [{"name": e["name"], "phone": e["phone"], "source_url": source} for e in emergency],
        "verified_at": entry.get("verified_at") if entry else None,
    }


def validate(data: dict | None = None) -> list[str]:
    """Problems in the crisis file. Every number must carry an official source and a date."""
    data = data or _load()
    problems = []
    for code, c in data["countries"].items():
        if len(code) != 2 or not code.isupper():
            problems.append(f"{code}: code pays invalide")
        if not c.get("sources") or not c.get("verified_at"):
            problems.append(f"{code}: sources ou date de vérification manquantes")
        for e in [*c.get("emergency", []), *c.get("suicide_prevention", []), *c.get("listening_services", [])]:
            if not e.get("phone", "").replace(" ", "").isdigit():
                problems.append(f"{code}/{e.get('name')}: numéro invalide")
            if not str(e.get("source_url", "")).startswith("https://") or not e.get("verified_at"):
                problems.append(f"{code}/{e.get('name')}: source ou date manquante")
        if sum(1 for e in c.get("emergency", []) if e.get("medical")) > 1:
            problems.append(f"{code}: plusieurs lignes médicales prioritaires")
    return problems
