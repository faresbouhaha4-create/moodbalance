# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

One MoodBalance identity on iOS and Android (Expo / React Native), following each system's native conventions: back gestures, sheets, date and time pickers, haptics. The web build is a development preview only.

## Users

People living with a bipolar spectrum disorder (bipolar I, bipolar II, cyclothymia), mostly French-speaking (Tunisia first, then international markets). They use the app daily on their phone, often for less than a minute, at very different energy and concentration levels. Some days they are exhausted and can barely make a decision. Other days their energy is unusually high and their sleep shorter. The same person has to be served well in both states.

Secondary audience: the healthcare professionals they choose to share a summary with, through a PDF the user generates. These professionals never have access to the app.

## Product Purpose

Help people follow their daily state (mood and related dimensions, sleep), understand their own patterns and changes from their usual habits over time, keep a structured private history, and prepare useful information for medical appointments. Success means the person comes back regularly without pressure, understands their own data, and talks about it more easily with their clinician.

MoodBalance is a personal support tool. It does not diagnose, does not detect episodes, does not replace treatment or medical follow-up, and is not an emergency service.

## Positioning

A tracker designed around the bipolar experience, not a generic wellbeing journal:

- multidimensional check-ins (mood, energy, sleep, irritability, anxiety, agitation, motivation, activity, impulsivity) instead of a single mood scale;
- comparison with the person's own baseline ("compared with your usual habits"), never with a norm;
- an interface that adapts to low-energy days (express check-in, few decisions);
- strong privacy: encrypted journal and notes, no data sales, no model training.

## Operating Context

- A quick daily check-in (express: a few taps; detailed: optional dimensions the user picks), sometimes several times a day.
- Logging the night: bedtime and wake time, regularity.
- A private journal, encrypted at rest.
- Analytics: cautious observations, nothing concluded before 7 days of data, the source numbers shown, correlation is never causation.
- Gentle, optional reminders that can be paused.
- A help space: personal support plan (encrypted), exercises, sourced resources, verified crisis information.
- A PDF report whose content the user chooses, shared through the phone's share sheet.

## Capabilities and Constraints

- Python backend (FastAPI, SQLAlchemy, Alembic, PostgreSQL in production, SQLite in dev and tests) and an Expo SDK 58 app (TypeScript, Expo Router, TanStack Query). The stack is fixed.
- Field-level encryption (Fernet/MultiFernet) of the journal, notes, comments and support plan. Losing the key makes that data unreadable. Rotation goes only through `python -m app.maintenance rotate-encryption-key`.
- No regressions on: data isolation between users, sessions, rate limiting, logs without personal content, existing APIs (only additive changes).
- Never infer a clinical state from the data or from the interactions. Never invent emergency numbers: `crisis_resources.json` contains only verified contacts.
- Not available yet: dark mode, Apple Health / Health Connect integration, languages other than French.

## Brand Commitments

- Name: MoodBalance. Voice: warm, informal "tu" in French, no judgment, no guilt-tripping, no medical jargon, no clinical labels applied to the user.
- Colors associated with states must never stigmatise (no red/green good/bad scale).

## Evidence on Hand

- 7 educational articles, sourced (NHS, NIMH, WHO), with status `pending_review`: never present them as clinically validated.
- 8 guided exercises (breathing, grounding, meditation, mindfulness, relaxation, sleep).
- No testimonials, no clinical study, no partners, no verified emergency numbers: none of these must be fabricated.

## Product Principles

1. The quickest path always works: a useful check-in takes a few seconds, and everything else is optional.
2. Describe, never interpret: observations about the person's own data, with their limits, never a diagnosis.
3. The user stays in control: hidden indicators, reminders that can be paused, export and deletion, nothing shared without action.
4. Calm on difficult days, no stimulation on high-energy days.
5. Privacy is a feature you can see and trust.

## Accessibility & Inclusion

WCAG 2.2 AA: contrasts, touch targets of at least 44–48 pt, screen readers (VoiceOver / TalkBack), text up to 160 %, reduced motion respected (system and in-app), information never carried by color alone, every indicator labelled. Mid-range phones, small screens (≥ 360 dp).
