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


def crisis_resources(country: str | None) -> dict:
    data = _load()
    entry = data["countries"].get(country or "", None)
    return {
        "disclaimer": data["disclaimer"],
        "universal_guidance": data["universal_guidance"],
        "directories": data["directories"],
        "country": country,
        "verified_contacts": entry["contacts"] if entry else [],
        "verified_at": entry.get("verified_at") if entry else None,
    }
