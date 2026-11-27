# MoodBalance

Application mobile de bien-être mental pour les personnes vivant avec un **trouble cyclothymique** :
suivi de l'humeur et du sommeil, journal privé chiffré, analyses prudentes et explicables,
exercices de relaxation, ressources éducatives, rappels doux et résumé PDF à partager
(si on le souhaite) avec un·e professionnel·le de santé.

> MoodBalance est un outil de bien-être. Il **ne pose aucun diagnostic**, ne prédit aucun épisode
> et **ne remplace pas** un accompagnement médical.

| Dossier | Contenu |
|---|---|
| [`backend/`](backend) | API Python — FastAPI, SQLAlchemy 2, Alembic, PostgreSQL, Pydantic v2 |
| [`mobile/`](mobile) | App Android/iOS — Expo SDK 58, React Native, TypeScript, Expo Router |
| [`docs/`](docs) | Architecture, sécurité & RGPD, éthique, déploiement, validation des contenus |
| [`infra/`](infra) | Sauvegardes chiffrées PostgreSQL |
| [`docker-compose.yml`](docker-compose.yml) | Postgres + Redis + API + sauvegardes |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | CI : tests backend (SQLite + PostgreSQL), typecheck + tests mobile, build Docker |

---

## Démarrage rapide

### 1. Backend

Prérequis : Python 3.12+ (testé en 3.14), PostgreSQL 15+ **ou** Docker.

**Avec Docker (recommandé)**

```powershell
Copy-Item backend/.env.example backend/.env   # puis renseigner SECRET_KEY et DATA_ENCRYPTION_KEY
docker compose up --build
```

L'API écoute sur http://localhost:8000 — documentation interactive : http://localhost:8000/docs.
Les migrations et la bibliothèque de contenus sont appliquées au démarrage du conteneur.

**Sans Docker (développement local, SQLite)**

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
$env:DATABASE_URL = "sqlite:///./dev.db"
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m app.seed demo      # contenus + compte démo (dev uniquement)
.venv\Scripts\uvicorn app.main:app --reload
```

Compte de démonstration (environnement `development` uniquement) : `demo@example.com` / `DemoPassword1`.
Les données démo ne sont jamais créées en staging/production (le script refuse).

### 2. Application mobile

Prérequis : Node 22+.

```powershell
cd mobile
npm install
$env:EXPO_PUBLIC_API_URL = "http://<IP-de-ton-PC>:8000/api/v1"   # le téléphone doit joindre l'API
npx expo start
```

- **Android / iOS** : les notifications locales, le stockage sécurisé (Keychain/Keystore) et le
  partage de PDF nécessitent un *development build* : `npx expo run:android` / `npx expo run:ios`,
  ou `npx eas-cli@latest build --profile development`.
- **Web** (`npx expo start --web`) : aperçu de développement uniquement — les jetons sont gardés en
  mémoire (un rechargement déconnecte) et les notifications sont désactivées.

### 3. Tests

```powershell
cd backend;  .venv\Scripts\ruff check app tests; .venv\Scripts\pytest -q   # 52 tests : auth, permissions inter-comptes, chiffrement + rotation des clés, analyses, PDF, migrations…
cd mobile;   npx tsc --noEmit; npx jest       # typecheck + 28 tests : parcours (connexion, check-in, vérification email), composants, client API, rappels
```

---

## État du produit

### ✅ Fonctionnalités terminées et vérifiées

| Module | Ce qui fonctionne | Vérification |
|---|---|---|
| **Onboarding** | 4 écrans (mission, fonctionnement, bénéfices, confidentialité), objectifs facultatifs, consentements explicites horodatés et versionnés | Testé dans l'app |
| **Authentification** | Inscription, connexion, déconnexion (1 appareil / tous), rotation des refresh tokens avec détection de rejeu, verrouillage après 5 échecs, réinitialisation du mot de passe, changement de mot de passe, **vérification de l'email par code à 6 chiffres** (haché, 30 min, 5 essais), liste/révocation des sessions, suppression du compte | Tests pytest + Jest + app |
| **Accueil** | Salutation, check-in du jour, résumé sommeil, courbe hebdomadaire, journal, exercice recommandé (règle expliquée), prochains rappels, accès aide | Testé dans l'app |
| **Humeur** | Humeur 0–10 à libellés personnalisables, énergie, irritabilité, stress (facultatifs), émotions + facteurs (avec ajouts libres), note chiffrée, plusieurs observations/jour, historique paginé, modification, suppression | Tests + app |
| **Sommeil** | Coucher/réveil, durée calculée (passage de minuit géré), qualité 1–5, réveils, commentaire chiffré, stats jour/7 j/30 j, régularité du coucher | Tests |
| **Journal** | CRUD, tags personnels, recherche (titre, texte, émotions), filtre par tag, lien facultatif vers un check-in, **titre et contenu chiffrés au repos**, jamais journalisés | Tests (chiffrement + logs) |
| **Analyse** | Courbes humeur / énergie / stress / irritabilité / sommeil, comparaison humeur-sommeil, historique hebdomadaire, périodes 14/30/90 j, observations prudentes avec « sur quoi c'est basé », **aucune conclusion sous 7 jours de données**, indicateurs masquables | Tests + app |
| **Bien-être** | 8 exercices (respiration, méditation, pleine conscience, ancrage, relaxation, sommeil), lecteur guidé avec cercle de respiration animé (désactivé si animations réduites), suivi des séances | Tests |
| **Rappels** | 5 types, heure, jours, activation, pause globale ou par rappel, désactivation globale, heures calmes, messages doux par défaut ; notifications **locales** synchronisées avec le serveur, fuseau de l'appareil | Tests (planification) |
| **Ressources** | 7 articles (une par catégorie demandée), sources citées, enregistrement, CRUD admin avec règle « publication = au moins une source » et « en production, seulement les contenus validés » | Tests |
| **Rapports** | PDF généré à la demande (sections au choix, période, notes exclues par défaut), partagé via la feuille de partage du téléphone, **jamais stocké ni envoyé** ; seul l'historique (dates) est conservé | Tests |
| **Confidentialité** | Export JSON complet (RGPD art. 20), suppression définitive en cascade, consultation des consentements, rotation de la clé de chiffrement (`python -m app.maintenance rotate-encryption-key`), aucune URL ni IP dans les logs (journal d'accès d'uvicorn neutralisé) | Tests + serveur réel |
| **Sécurité psychologique** | Messages non culpabilisants, masquage d'indicateurs, rappels facultatifs, écran d'aide sans aucun numéro inventé | Tests |

### ⚠️ Limitations connues

- **Mode sombre** : non implémenté (les tokens sont prêts pour l'ajouter).
- **Intégration Apple Santé / Health Connect** : non implémentée. Le modèle `sleep_records.source`
  est prévu pour cela ; la saisie manuelle fonctionne sans elle.
- **Recherche dans le journal** : effectuée côté serveur sur les entrées déchiffrées de l'utilisateur
  (le chiffrement interdit la recherche SQL). Adaptée à des volumes individuels (milliers d'entrées).
- **Tâches asynchrones (Celery)** : non utilisées — aucune n'est nécessaire dans le MVP (rappels locaux,
  PDF généré en < 1 s). Redis n'est utilisé que pour la limitation de débit multi-instance.
- **Tests sur appareils réels Android/iOS** : la logique et les composants sont testés (Jest) et l'app a été
  exercée en aperçu web ; un passage sur appareils physiques/simulateurs reste à faire avant la bêta.
- **Langue** : interface en français uniquement.

### 🔧 À configurer avant une mise en production

| Élément | Où |
|---|---|
| `SECRET_KEY`, `DATA_ENCRYPTION_KEY` (gestionnaire de secrets ; **perdre la clé de chiffrement rend les journaux illisibles**) | `backend/.env` |
| Serveur SMTP pour la réinitialisation du mot de passe | `SMTP_*` |
| PostgreSQL managé + `BACKUP_PASSPHRASE` + stockage hors site des sauvegardes | `docker-compose.yml`, [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Redis dès plusieurs workers/instances de l'API (sinon la limitation de débit est par processus) | `REDIS_URL` |
| Sentry (facultatif, PII désactivées) | `SENTRY_DSN` |
| URLs de l'API par environnement, identifiants EAS, comptes stores | [`mobile/eas.json`](mobile/eas.json), `app.json` |
| **Validation clinique des 7 articles** (statut actuel : `pending_review`) | [docs/CONTENT_REVIEW.md](docs/CONTENT_REVIEW.md) |
| **Numéros d'urgence vérifiés par pays** (aucun n'est fourni par défaut, volontairement) | `backend/app/content/crisis_resources.json` |
| Conditions d'utilisation et politique de confidentialité rédigées par un juriste ; déclaration/autorisation INPDP (Tunisie) ; DPO/AIPD si RGPD | [docs/SECURITY_PRIVACY.md](docs/SECURITY_PRIVACY.md) |
| Compte administrateur : `python -m app.seed admin email@domaine` | — |
| **Icônes et écran de démarrage** : ce sont encore les visuels par défaut du template Expo | `mobile/assets/`, `app.json` |
| **Licence du projet** : aucune pour l'instant (tous droits réservés par défaut) — la licence MIT du template Expo a été retirée | `LICENSE` à la racine |

---

## Documentation

- [Architecture technique](docs/ARCHITECTURE.md)
- [Sécurité, confidentialité, RGPD & loi tunisienne](docs/SECURITY_PRIVACY.md)
- [Principes éthiques et sécurité psychologique](docs/ETHICS.md)
- [Déploiement (dev / staging / production)](docs/DEPLOYMENT.md)
- [Validation des contenus de santé](docs/CONTENT_REVIEW.md)
- API : OpenAPI interactive sur `/docs` et `/redoc` (désactivées en production), résumé dans [docs/API.md](docs/API.md)
