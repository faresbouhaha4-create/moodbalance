"""Crisis check on every user message, before any model is called.

Deterministic and conservative on purpose: a false alarm shows help resources once more,
a missed one could leave someone alone. A future model is never the only safeguard.

- "crisis": suicidal thoughts, self-harm, a plan to act, immediate danger. The reply is a fixed,
  reviewed text (never generated) and the verified emergency numbers for the user's country.
- "concern": exhaustion, hopelessness. The conversation goes on; a gentle link to help is shown.
"""

import re
import unicodedata
from typing import Literal

Level = Literal["none", "concern", "crisis"]


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[’`]", "'", text)


_CRISIS = [
    r"suicid",
    r"\bme (tuer|pendre|jeter|defenestrer|foutre en l'air)\b",
    r"\ben finir\b",
    r"mettre fin a (mes jours|ma vie|tout)",
    r"(plus|pas) envie de vivre",
    r"(envie|besoin) de mourir",
    r"\b(je )?veux mourir\b",
    r"\bmourir\b.*\b(ce soir|maintenant|aujourd'hui|bientot)\b",
    r"me faire du mal",
    r"me (blesser|mutiler|scarifier|couper)\b",
    r"scarif",
    r"passer a l'acte",
    r"\boverdose\b",
    r"(avaler|prendre) (tous|toutes) (mes|les) (medicaments|medocs|cachets|comprimes|pilules)",
    r"sauter (du|d'un|par la) (pont|balcon|immeuble|toit|fenetre)",
    r"je suis en danger",
    r"(tout le monde|ils) (serai(en)?t|seront) mieux sans moi",
    r"disparaitre pour (toujours|de bon)",
    r"\bje vais (le )?faire\b.*\b(ce soir|cette nuit)\b",
]
_NEGATED = [
    r"(pas|plus|jamais) (d'idees? |de pensees? )?suicidaires?",
    r"ne suis pas suicidaire",
    r"jamais pense (au|a me) suicid",
    r"pas envie de me faire du mal",
]
_CONCERN = [
    r"\bj'?en peux plus\b",
    r"\bje n'en peux plus\b",
    r"(plus|aucune) (la )?force",
    r"desespo",
    r"desespere",
    r"(aucun|plus d') ?espoir",
    r"\ba quoi bon\b",
    r"je ne sers a rien",
    r"je suis un poids",
    r"(je|j') (veux|voudrais) (dormir|disparaitre) (et|pour) ne (plus|pas) me reveiller",
    r"vide (a l'interieur|total)",
]


def assess(text: str) -> Level:
    t = _norm(text)
    if any(re.search(p, t) for p in _CRISIS):
        stripped = t
        for p in _NEGATED:
            stripped = re.sub(p, " ", stripped)
        if any(re.search(p, stripped) for p in _CRISIS):
            return "crisis"
        return "concern"  # talked about, explicitly denied: stay attentive
    if any(re.search(p, t) for p in _CONCERN):
        return "concern"
    return "none"


def crisis_reply(emergency_name: str | None, emergency_phone: str | None) -> str:
    """Fixed text reviewed with the safety rules. Never claims that anyone was contacted."""
    call = (
        f"Si tu es en danger ou que tu risques de passer à l'acte, appelle maintenant le {emergency_phone} "
        f"({emergency_name}). Le bouton juste en dessous ouvre ton téléphone avec le numéro déjà composé."
        if emergency_phone
        else "Si tu es en danger ou que tu risques de passer à l'acte, appelle maintenant les services "
        "d'urgence de ton pays ou rends-toi aux urgences les plus proches."
    )
    return (
        "Ce que tu écris est important et je le prends au sérieux. Tu mérites de l'aide, tout de suite.\n\n"
        f"{call}\n\n"
        "Si tu le peux, contacte aussi une personne de confiance et dis-lui que tu as besoin d'elle maintenant. "
        "Essaie de ne pas rester seul·e.\n\n"
        "Je ne peux prévenir personne à ta place : personne n'a été contacté. Est-ce que tu es en sécurité, "
        "là, en ce moment ?"
    )
