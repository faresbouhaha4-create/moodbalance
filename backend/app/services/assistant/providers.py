"""Provider-independent layer for « Mon assistant ».

Every provider implements `reply(system, context, history) -> ProviderReply`. The rest of the
feature (storage, safety, consent, UI) never depends on which one is active, so connecting a
real model means setting ASSISTANT_PROVIDER and a key — nothing else changes.

- DemoProvider: scripted, theme-aware replies for development and demos. It is NOT an AI and
  is always labelled "demo" (stored on the message, shown in the app).
- AnthropicProvider: Claude through the official `anthropic` SDK (installed only when used).
"""

import logging
import random
import re
import unicodedata
from dataclasses import dataclass, field
from typing import Protocol

from app.core.config import get_settings

logger = logging.getLogger("moodbalance.assistant")


@dataclass
class Turn:
    role: str  # "user" | "assistant"
    content: str


@dataclass
class ProviderReply:
    text: str
    provider: str
    model: str | None = None
    suggestions: list[str] = field(default_factory=list)  # exercise slugs


class ProviderError(Exception):
    """The provider could not answer. The user's message stays saved; they can retry."""


class AssistantProvider(Protocol):
    name: str

    def reply(self, system: str, context: str | None, history: list[Turn]) -> ProviderReply: ...


# ---------------------------------------------------------------------------------- demo


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in text if not unicodedata.combining(c))


# theme -> (keywords, reflections, questions, exercise slug or None)
_THEMES: dict[str, tuple[list[str], list[str], list[str], str | None]] = {
    "sleep": (
        ["dors", "dormir", "sommeil", "nuit", "insomn", "reveil", "fatigu", "couche"],
        [
            "Le sommeil qui change, ça pèse sur tout le reste : l'énergie, la patience, la façon de voir les choses.",
            "Quand les nuits se dérèglent, les journées deviennent souvent plus difficiles à tenir.",
        ],
        [
            "Qu'est-ce qui a changé exactement : l'heure du coucher, les réveils, ou le besoin de sommeil lui-même ?",
            "Depuis combien de temps tu remarques ce changement ?",
            "Comment tu te sens le matin, après ces nuits-là ?",
            "Qu'est-ce que tu fais en général quand tu te réveilles la nuit ?",
        ],
        "rituel-du-soir",
    ),
    "high_energy": (
        ["agite", "plein d'energie", "pas besoin de dormir", "speed", "mille idees", "tourne vite", "excite"],
        [
            "On dirait que beaucoup de choses s'accélèrent en ce moment.",
            "Cette énergie peut être agréable et épuisante à la fois.",
        ],
        [
            "Est-ce que cette énergie te paraît différente de ton rythme habituel ?",
            "Comment se passent tes nuits avec tout ça ?",
            "Est-ce que des proches ont remarqué quelque chose de différent chez toi ?",
        ],
        "respiration-apaisante-4-6",
    ),
    "irritability": (
        ["irrit", "colere", "enerve", "agace", "nerfs", "crie", "dispute", "exploser"],
        [
            "L'irritabilité est épuisante, pour soi comme pour les relations, "
            "et elle n'est pas un défaut de caractère.",
            "Tu décris une tension qui monte vite. C'est difficile à vivre.",
        ],
        [
            "Qu'est-ce qui s'est passé juste avant que ça monte ?",
            "Est-ce que tu sens venir ces moments, ou est-ce qu'ils te surprennent ?",
            "Qu'est-ce qui t'aide, d'habitude, à redescendre un peu ?",
        ],
        "respiration-apaisante-4-6",
    ),
    "anxiety": (
        ["stress", "angoiss", "anxi", "inquiet", "peur", "panique", "boule au ventre", "rumin"],
        [
            "Ce stress semble prendre beaucoup de place.",
            "Quand l'inquiétude tourne en boucle, il devient dur de penser à autre chose.",
        ],
        [
            "Qu'est-ce qui t'inquiète le plus, là, maintenant ?",
            "Est-ce que ce stress est lié à quelque chose de précis, ou plutôt diffus ?",
            "Où le sens-tu dans ton corps, ce stress ?",
        ],
        "respiration-carree",
    ),
    "sadness": (
        ["triste", "pleur", "deprim", "bas", "vide", "seul", "mal", "lourd", "difficile"],
        [
            "Ça a l'air lourd, ce que tu traverses.",
            "Merci de le dire. Ce n'est pas toujours simple de mettre ça en mots.",
        ],
        [
            "Depuis quand tu te sens comme ça ?",
            "Qu'est-ce qui pèse le plus en ce moment ?",
            "Est-ce qu'il y a quelqu'un autour de toi à qui tu peux en parler ?",
        ],
        "observer-une-emotion",
    ),
    "confusion": (
        ["comprends pas", "comprendre ce que je ressens", "melange", "perdu", "confus", "sais pas ce que", "flou"],
        [
            "Ne pas savoir ce qu'on ressent, c'est déjà quelque chose à accueillir. Les émotions peuvent se mélanger.",
            "Parfois, plusieurs émotions se superposent et tout devient flou.",
        ],
        [
            "Si tu regardes ton corps, là, qu'est-ce que tu remarques : tension, fatigue, agitation ?",
            "Est-ce qu'un moment de la journée a fait basculer ce que tu ressens ?",
            "Si tu devais choisir un mot, même approximatif, lequel viendrait en premier ?",
        ],
        "observer-une-emotion",
    ),
    "relationships": (
        [
            "famille",
            "parent",
            "mere",
            "pere",
            "ami",
            "copain",
            "copine",
            "couple",
            "partenaire",
            "mari",
            "femme",
            "collegue",
        ],
        [
            "Les relations sont souvent les premières touchées quand l'humeur bouge, "
            "et ça peut créer beaucoup de malentendus.",
            "Ce qui se passe avec cette personne semble compter pour toi.",
        ],
        [
            "Comment tu aimerais que ça se passe, idéalement ?",
            "Est-ce que cette personne sait ce que tu traverses en ce moment ?",
            "Qu'est-ce que tu aurais envie de lui dire, si c'était plus simple ?",
        ],
        None,
    ),
    "work": (
        ["travail", "boulot", "taf", "bureau", "etudes", "examen", "cours", "fac", "ecole", "concentr", "patron"],
        [
            "Le travail ou les études demandent une régularité qui n'est pas toujours "
            "compatible avec les variations d'humeur.",
            "Tenir le rythme quand la concentration fluctue, c'est un vrai effort.",
        ],
        [
            "Qu'est-ce qui est le plus difficile en ce moment de ce côté-là ?",
            "Est-ce qu'il y a une petite chose qui allégerait ta semaine ?",
            "Est-ce que ton entourage au travail ou à l'école sait que c'est une période compliquée ?",
        ],
        None,
    ),
}

_OPENINGS = [
    "Je t'écoute.",
    "Merci de partager ça.",
    "D'accord, je vois un peu mieux.",
    "Je comprends que ce n'est pas simple.",
]
_GENERIC_QUESTIONS = [
    "Tu veux m'en dire un peu plus ?",
    "Qu'est-ce qui t'a donné envie d'en parler aujourd'hui ?",
    "Comment ça se passe pour toi en ce moment, au quotidien ?",
]
_EXERCISE_NAMES = {
    "rituel-du-soir": "le rituel de préparation au sommeil",
    "respiration-apaisante-4-6": "l'expiration longue",
    "respiration-carree": "la respiration carrée",
    "observer-une-emotion": "l'exercice « Accueillir une émotion »",
}


class DemoProvider:
    """Scripted replies. Deterministic per conversation length; never claims to be an AI."""

    name = "demo"

    def reply(self, system: str, context: str | None, history: list[Turn]) -> ProviderReply:
        user_msgs = [t.content for t in history if t.role == "user"]
        last = _norm(user_msgs[-1] if user_msgs else "")
        rng = random.Random(len(history) * 7919 + len(last))  # varied, reproducible in tests
        themes = [k for k, (words, *_rest) in _THEMES.items() if any(w in last for w in words)]

        said = " ".join(t.content for t in history if t.role == "assistant")

        def pick(options: list[str], fallback: list[str] | None = None) -> str:
            # Never repeat a sentence already said in this conversation
            fresh = [o for o in options if o not in said] or [o for o in fallback or [] if o not in said]
            return rng.choice(fresh or options)

        parts = [pick(_OPENINGS)]
        suggestions: list[str] = []
        if themes:
            # Prefer a theme not yet addressed, so the conversation moves forward
            fresh_themes = [k for k in themes if not any(r in said for r in _THEMES[k][1])]
            words, reflections, questions, exercise = _THEMES[(fresh_themes or themes)[0]]
            parts.append(pick(reflections))
            if len(themes) > 1:
                also = "Tu évoques aussi d'autres choses ; on peut les prendre une par une, à ton rythme."
                if also not in said:
                    parts.append(also)
            # Any mentioned theme may bring its exercise, once per conversation
            exercise = next((ex for k in themes if (ex := _THEMES[k][3]) and _EXERCISE_NAMES[ex] not in said), None)
            if exercise and len(user_msgs) >= 2:
                parts.append(
                    f"Si tu en as envie, {_EXERCISE_NAMES[exercise]} pourrait t'aider à souffler un peu. "
                    "Tu le trouveras juste en dessous."
                )
                suggestions.append(exercise)
            parts.append(pick(questions, _GENERIC_QUESTIONS))
        else:
            parts.append(pick(_GENERIC_QUESTIONS))
        if context and "Sommeil" in context and "sleep" in themes:
            parts.insert(
                2, "D'après les nuits que tu as notées dans MoodBalance, ça vaut la peine d'y prêter attention."
            )
        if len(user_msgs) >= 4 and len(user_msgs) % 4 == 0:
            parts.append(
                "Si ce que tu ressens dure ou s'intensifie, en parler avec ton médecin "
                "ou ton psychologue peut vraiment aider."
            )
        text = " ".join(parts)
        return ProviderReply(text=re.sub(r"\s+", " ", text).strip(), provider=self.name, suggestions=suggestions)


# ---------------------------------------------------------------------------------- Claude


class AnthropicProvider:
    """Claude through the official SDK. Requires `pip install anthropic` and ANTHROPIC_API_KEY."""

    name = "anthropic"

    def __init__(self, model: str):
        self.model = model

    def reply(self, system: str, context: str | None, history: list[Turn]) -> ProviderReply:
        try:
            import anthropic  # noqa: PLC0415 - optional dependency, loaded only when configured
        except ImportError as e:
            raise ProviderError("Le SDK anthropic n'est pas installé") from e
        client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
        # Stable instructions first (cacheable); consented context in its own system block.
        system_blocks = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}]
        if context:
            system_blocks.append({"type": "text", "text": context})
        try:
            # Server-side fallback: if the model declines, the API re-runs the request on a
            # fallback model chosen by refusal category, inside the same call.
            response = client.beta.messages.create(
                model=self.model,
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                max_tokens=16000,
                system=system_blocks,
                thinking={"type": "adaptive"},
                output_config={"effort": "medium"},
                messages=[{"role": t.role, "content": t.content} for t in history],
            )
        except anthropic.RateLimitError as e:
            raise ProviderError("Le service est très sollicité, réessaie dans un instant") from e
        except anthropic.APIStatusError as e:
            logger.warning("Assistant provider error %s", e.status_code)
            raise ProviderError("Le service de l'assistant n'a pas pu répondre") from e
        except anthropic.APIConnectionError as e:
            raise ProviderError("Le service de l'assistant est injoignable") from e
        if response.stop_reason == "refusal":
            raise ProviderError("refusal")
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        if not text:
            raise ProviderError("Réponse vide")
        suggestions = [slug for slug, name in _EXERCISE_NAMES.items() if name.split(" ", 1)[-1] in text.lower()]
        return ProviderReply(text=text, provider=self.name, model=response.model, suggestions=suggestions)


def get_provider() -> AssistantProvider:
    s = get_settings()
    if s.assistant_provider == "anthropic":
        return AnthropicProvider(s.assistant_model)
    return DemoProvider()


# Replaceable in tests
override: AssistantProvider | None = None


def active_provider() -> AssistantProvider:
    return override or get_provider()
