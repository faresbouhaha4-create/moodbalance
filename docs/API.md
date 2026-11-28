# API MoodBalance — résumé

Base : `/api/v1`. Authentification : `Authorization: Bearer <access_token>`.
Documentation complète et interactive (OpenAPI) : `/docs` ou `/redoc` sur une instance de dev/staging.

| Domaine | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/logout-all` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `POST /auth/change-password` · `POST /auth/verify-email/request` · `POST /auth/verify-email/confirm` |
| Compte | `GET/PATCH/DELETE /me` · `GET /me/export` · `GET/PATCH /me/preferences` · `GET/PATCH /me/notification-preferences` · `GET/POST /me/consents` · `GET /me/sessions` · `DELETE /me/sessions/{id}` |
| Humeur | `GET/POST /mood-entries` · `GET/PATCH/DELETE /mood-entries/{id}` |
| Sommeil | `GET/POST /sleep-records` · `GET /sleep-records/stats?period=day\|week\|month` · `GET/PUT/DELETE /sleep-records/{id}` |
| Journal | `GET/POST /journal/entries` (`q`, `tag`, `start`, `end`) · `GET/PATCH/DELETE /journal/entries/{id}` · `GET/POST /journal/tags` · `DELETE /journal/tags/{id}` |
| Analyse | `GET /dashboard` · `GET /analytics/overview?days=7..365` (ou `start`/`end`) |
| Rapports | `POST /reports/pdf` (renvoie `application/pdf`) · `GET /reports/history` · `GET /reports/default-period` |
| Bien-être | `GET /wellness/exercises` · `GET /wellness/exercises/{slug}` · `POST /wellness/exercises/{slug}/complete` · `GET /wellness/progress` |
| Ressources | `GET /resources` · `GET /resources/{slug}` · `PUT/DELETE /resources/{slug}/save` |
| Rappels | `GET/POST /reminders` · `GET /reminders/upcoming` · `GET /reminders/templates` · `PATCH/DELETE /reminders/{id}` |
| Sécurité | `GET /safety/crisis-resources?country=XX` · `GET /safety/countries` (publics ; `medical_emergency` = SAMU du pays, `emergency_services_notified_automatically` toujours `false`) |
| SOS | `GET/POST /sos/contacts` · `PATCH/DELETE /sos/contacts/{id}` · `POST /sos/contacts/{id}/invite` · `POST/GET /sos/alerts` · `GET /sos/alerts/{id}` · `POST /sos/alerts/{id}/retry` · `POST /sos/alerts/{id}/resolve` — pages publiques des destinataires : `/sos/consent/{token}`, `/sos/ack/{token}` ; webhook SMS : `POST /sos/provider/sms-status?secret=` (voir [SOS.md](SOS.md)) |
| Assistant | `GET /assistant/status` · `GET/PUT /assistant/settings` (consentement par catégorie : `mood`, `sleep`, `journal`, `trends`, `exercises`) · `GET/POST /assistant/conversations` · `GET/PATCH/DELETE /assistant/conversations/{id}` · `POST /assistant/conversations/{id}/messages` → `{user_message, reply, safety}` (voir [ASSISTANT.md](ASSISTANT.md)) |
| Admin | `GET/POST /admin/resources` · `PATCH/DELETE /admin/resources/{id}` · `POST /admin/exercises` · `DELETE /admin/exercises/{id}` |
| Plan de soutien | `GET/PUT/DELETE /support-plan` (champs chiffrés : `warning_signs`, `helpful_actions`, `trusted_contacts`, `care_agreements`, `reminders_to_self`) |
| Ops | `GET /health` (à la racine, hors préfixe `/api/v1`) |

Conventions : dates ISO 8601 avec fuseau horaire obligatoire en entrée ; sorties en UTC ;
erreurs `{"detail": "message"}` ou liste Pydantic pour la validation (422) ; pagination
`{items, total, limit, offset}` ; une ressource d'un autre compte renvoie toujours 404.

Champs ajoutés (rétrocompatibles) : `mood-entries` accepte et renvoie `anxiety`, `agitation`, `motivation`,
`activity`, `impulsivity` (0–10, facultatifs) ; `me/preferences` expose `checkin_dimensions` ; `analytics/overview`
renvoie `usual_comparison` (7 derniers jours vs 28 précédents) et `previous_period` ; `dashboard.last_sleep`
inclut `bedtime`, `wake_time` et `usual_minutes`.
