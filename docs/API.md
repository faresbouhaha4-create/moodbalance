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
| Sécurité | `GET /safety/crisis-resources?country=XX` (public) |
| Admin | `GET/POST /admin/resources` · `PATCH/DELETE /admin/resources/{id}` · `POST /admin/exercises` · `DELETE /admin/exercises/{id}` |
| Ops | `GET /health` (à la racine, hors préfixe `/api/v1`) |

Conventions : dates ISO 8601 avec fuseau horaire obligatoire en entrée ; sorties en UTC ;
erreurs `{"detail": "message"}` ou liste Pydantic pour la validation (422) ; pagination
`{items, total, limit, offset}` ; une ressource d'un autre compte renvoie toujours 404.
