# Architecture

```
┌──────────────────────────┐      HTTPS / JSON (Bearer JWT)      ┌──────────────────────────────┐
│  App mobile (Expo / RN)  │ ──────────────────────────────────▶ │  API FastAPI (Python)        │
│  - Expo Router (écrans)  │                                     │  routes → services → repos   │
│  - TanStack Query (cache)│ ◀────────────────────────────────── │  Pydantic (validation)       │
│  - Zustand (session)     │                                     │  SQLAlchemy 2 (ORM)          │
│  - SecureStore (jetons)  │                                     └──────────────┬───────────────┘
│  - Notifications locales │                                                    │
└──────────────────────────┘                                     ┌──────────────▼───────────────┐
                                                                 │ PostgreSQL (Alembic)         │
                                                                 │ Redis (rate limit, optionnel)│
                                                                 └──────────────────────────────┘
```

## Backend (`backend/app`)

| Couche | Dossier | Rôle |
|---|---|---|
| Configuration | `core/config.py` | Variables d'environnement (pydantic-settings), garde-fous prod (clés obligatoires) |
| Sécurité | `core/security.py` | Argon2id, JWT d'accès (15 min), jetons opaques hachés (refresh, reset), chiffrement Fernet |
| Transverse | `core/rate_limit.py`, `core/logging.py` | Limitation de débit (mémoire/Redis), logs d'accès sans contenu, en-têtes de sécurité |
| Modèles | `models/` | 19 tables SQLAlchemy (voir ci-dessous) |
| Schémas | `schemas/` | Contrats Pydantic d'entrée/sortie (miroir de `mobile/src/api/types.ts`) |
| Dépôts | `repositories/` | `OwnedRepository` : **toute requête sur une donnée privée est filtrée par `user_id`** ; un élément d'un autre compte renvoie 404 |
| Services | `services/` | Logique métier : auth, suivi, analyses, rappels, rapports PDF, export, tableau de bord, sécurité |
| Routes | `api/routes/` | Fines : validation → service → réponse |
| Contenus | `content/` | Bibliothèque initiale (exercices, articles), ressources de crise vérifiables |

### Modèle de données

`users`, `user_preferences`, `notification_preferences`, `consent_records` (append-only),
`auth_sessions` (refresh tokens hachés), `password_reset_tokens`, `email_verification_codes` (codes hachés),
`mood_entries` + `mood_emotions`, `sleep_records`,
`journal_entries` + `journal_tags` + `journal_entry_tags`,
`reminders`, `wellness_exercises` + `exercise_completions`,
`educational_resources` + `saved_resources`, `report_exports` (métadonnées seulement).

- Clés primaires UUID, clés étrangères `ON DELETE CASCADE` vers `users` (suppression de compte complète).
- Contraintes `CHECK` sur toutes les échelles (0–10, 1–5), cohérence coucher < réveil.
- Index composites `(user_id, date)` pour les historiques et analyses.
- Horodatages `timestamptz` en UTC ; `local_date` / `sleep_date` calculés dans le fuseau de
  l'utilisateur au moment de l'enregistrement, pour des agrégations quotidiennes justes.
- Colonnes chiffrées (`EncryptedText`) : `journal_entries.title/content`, `mood_entries.note`, `sleep_records.comment`.

### Analyses (`services/analytics_service.py`)

Statistiques descriptives uniquement (moyennes, min/max, écart-type, médiane, corrélation de Pearson) :
- aucune observation avant **7 jours** avec humeur, aucune comparaison avant **7 paires** sommeil/humeur ;
- chaque observation renvoie `basis` (les chiffres utilisés) et un avertissement « corrélation ≠ cause » ;
- les indicateurs masqués par l'utilisateur ne sont ni calculés ni renvoyés.

L'architecture prévoit d'ajouter d'autres « générateurs d'observations » au même format
(`Insight{id,title,text,basis,caution}`) — résumés hebdomadaires, suggestions de contenus — sans changer l'app.

## Mobile (`mobile/src`)

| Dossier | Rôle |
|---|---|
| `app/` | Routes Expo Router : `(public)` (onboarding, auth), `(tabs)` (Accueil, Suivi, Journal, Analyse, Plus), écrans modaux et détails. Les groupes sont protégés par `Stack.Protected`. |
| `components/ui` | Design system : `Text`, `Button`, `Card`, `Screen`, `Row`, `Section`, `TextField`, `LevelPicker`, `Chip(Selector)`, `Segmented`, `ToggleRow`, états de chargement/erreur/vide, toasts, `FadeIn` |
| `components/charts` | Graphiques SVG maison (lignes lissées avec trous honnêtes pour les jours manquants, barres) |
| `api/` | Client HTTP (refresh automatique, erreurs traduites), endpoints typés, types |
| `state/` | Session (Zustand + SecureStore), cache TanStack Query et clés |
| `hooks/` | Préférences, mouvement réduit, synchronisation des rappels |
| `services/` | Planification des notifications locales |
| `theme/` | Tokens : palette « Nocturne », typographie Fraunces + Manrope, espacements, rayons, mouvements |
| `utils/` | Formatage FR, validation, calculs de nuit |

### Design system

- Palette : bleu nuit `#1E2340` (identité, surfaces héros), lavande `#6E61C4` (actions, contraste 4,9:1),
  blanc cassé `#F7F5FB` (fond), teintes douces dédiées aux données (énergie, sommeil, stress, irritabilité).
- Typographie : **Fraunces** (titres, chaleureuse et éditoriale) + **Manrope** (texte, très lisible).
- Accessibilité : cibles ≥ 48 px, rôles et libellés pour lecteurs d'écran, `LevelPicker` réglable
  (`adjustable` + actions incrément/décrément), texte agrandissable jusqu'à ×1,6,
  animations désactivées si le système ou l'utilisateur le demande.
