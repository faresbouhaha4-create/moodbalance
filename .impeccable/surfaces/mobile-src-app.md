---
version: 1
slug: "mobile-src-app"
primary_target: "mobile/src/app"
related_targets: []
---

# MoodBalance — application mobile (iOS / Android)

Scope: the whole mobile app (mobile/src/app), mode Operate. Audience and job in PRODUCT.md. Primary task: a check-in in a few seconds, then reading one's own history and changes from usual habits. Constraints: Expo/React Native native controls, adaptive (iOS and Android conventions), WCAG AA, reduced motion, no information carried by color alone.

Chosen direction: « Lumière de fin d'après-midi » (decision round 3, assigned card). Memorable moment: the arc of the day, with today's check-ins placed on it.

## Direction contract

THESIS: The day reads like the course of the light. Each check-in sits on the arc of the day, warm and without judgment. Refuses the category default: a stack of white cards on lavender with emoji faces.

OWN-WORLD: Sunlit limewash ground (#F1ECE6), deep indigo shade (#2D3566) reserved for actions, deep ochre light (#D49A3A) for "now" and high levels, olive wood (#6F7A52) for sleep, ink (#2A2521). Hairline separators (#D8CEC3), no shadows, flat fills, Bricolage Grotesque for headings and figures, Atkinson Hyperlegible for text.

STORY: The person opens the app, immediately sees where they are in their day, records how they feel in one tap, then understands what is changing from their usual habits, without being judged or labelled.

FIRST VIEWPORT: Small date at top left, "Bonsoir, Alex." headline, "Aide" pill at top right. Below, at full width, the arc of the day (dawn → night), dotted for the path still ahead, ochre for elapsed time, check-ins as indigo discs carrying their value, an ochre "now" dot. A single descriptive sentence. Indigo pill-shaped check-in button at full width. Then hairline rows: last night compared with usual, next reminder. Five-item tab bar.

FORM: Mediterranean home in late-afternoon light, position 4 on the ordered grounded list (round 2 after reroll), seed:ff98b63a251bd17d.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Raised lines kept from the challengers
- States read by shape as well as color: a day with no entry is dotted, not greyed out.
- The action color is reserved for what can be done now.
- The journal reads at a comfortable measure, with real margins.
- Tapping a day opens it in place.
- Flat fills, no decorative gradients or grain.
