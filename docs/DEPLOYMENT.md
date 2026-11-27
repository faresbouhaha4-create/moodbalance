# Déploiement

## Environnements

| | development | staging | production |
|---|---|---|---|
| `ENVIRONMENT` | `development` | `staging` | `production` |
| Base | SQLite ou Postgres local | Postgres managé | Postgres managé (HA) |
| Clés | valeurs de dev tolérées | **obligatoires** (refus de démarrer sinon) | **obligatoires** |
| Données démo | `python -m app.seed demo` autorisé | refusé | refusé |
| Articles non validés | publiés (pour tester) | non publiés | publication refusée par l'API |
| `/docs` | oui | oui | désactivé |
| App mobile (EAS) | profil `development` | profil `staging`, canal `staging` | profil `production` |

## Backend

1. Générer les secrets :
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(64))"                               # SECRET_KEY
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"  # DATA_ENCRYPTION_KEY
   ```
   Les stocker dans le gestionnaire de secrets de l'hébergeur (jamais dans Git).
2. Construire et lancer l'image `backend/Dockerfile` (utilisateur non-root, healthcheck `/health`).
   Au démarrage : `alembic upgrade head`, puis `python -m app.seed content` (idempotent), puis uvicorn.
3. Placer l'API derrière un reverse proxy TLS (Caddy, Nginx, ou load balancer de l'hébergeur) ;
   uvicorn est lancé avec `--proxy-headers` pour la limitation de débit par IP.
4. Plus d'un worker (`WEB_CONCURRENCY`, 1 par défaut) ou d'une instance ⇒ définir `REDIS_URL`, sinon chaque processus compte les tentatives séparément.
5. Créer un administrateur : `python -m app.seed admin admin@domaine.tld` (le compte doit exister).
6. Rotation annuelle (ou en cas de doute) de `DATA_ENCRYPTION_KEY` : procédure dans [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md#rotation-de-la-clé-de-chiffrement).
7. Ne jamais réactiver le journal d'accès d'uvicorn (`--no-access-log`) : il enregistre les URL complètes et les IP.

## Sauvegardes

- Service `backup` du `docker-compose.yml` : dump quotidien, chiffré AES-256 avec `BACKUP_PASSPHRASE`, rétention 30 jours.
- En production, préférer en plus les sauvegardes PITR de l'hébergeur Postgres, et copier les dumps chiffrés hors site.
- Tester une restauration chaque trimestre : `gpg -d fichier.sql.gz.gpg | gunzip | psql "$DATABASE_URL"`.
- La clé `DATA_ENCRYPTION_KEY` doit être sauvegardée séparément : sans elle, les journaux restaurés sont illisibles.

## Monitoring

- `GET /health` (vérifie la connexion à la base) pour les sondes.
- Logs d'accès structurés (`request_id`, route, statut, durée) ; en-tête `X-Request-ID` renvoyé.
- Sentry facultatif (`SENTRY_DSN`) : `send_default_pii=False` et nettoyage des corps, cookies, query strings et en-têtes `Authorization`.

## Application mobile

```powershell
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --profile staging --platform all
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform all
```

- Renseigner les URLs d'API réelles dans `eas.json`, les identifiants `ios.bundleIdentifier` /
  `android.package` (`app.moodbalance` par défaut) et les comptes Apple / Google Play.
- Fiches stores : catégorie « Santé et forme », déclarations de confidentialité (App Store Privacy,
  Google Data Safety) cohérentes avec [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md), mention claire
  « ne remplace pas un avis médical ».
- Lien profond de réinitialisation : `moodbalance://reset-password?token=…` (schéma `moodbalance`).

## CI/CD

`.github/workflows/ci.yml` : tests backend sur SQLite puis PostgreSQL, migrations montée/descente,
typecheck + Jest mobile, build Docker. Le déploiement continu (push d'image, `eas build` sur tag)
est à brancher selon l'hébergeur choisi.
