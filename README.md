# MoodBalance

Application mobile d'accompagnement au quotidien pour les personnes vivant avec un **trouble du spectre
bipolaire** (types I et II, cyclothymie) : check-in multidimensionnel (humeur, énergie, sommeil, et au choix
anxiété, motivation, activité, agitation, impulsivité…), comparaison avec ses **propres habitudes**,
journal privé chiffré, plan de soutien personnel chiffré, analyses prudentes et explicables, pratiques
apaisantes, ressources sourcées, rappels doux et résumé PDF à partager (si on le souhaite) avec son soignant.

Direction visuelle : « Lumière de fin d'après-midi » (voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#design-system)).
Le produit est décrit dans [PRODUCT.md](PRODUCT.md).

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

## Application Preview

Captures réelles de l'application en fonctionnement (build web Expo, compte de démonstration fictif « Alex »,
données générées par `python -m app.seed demo`). Aucune donnée personnelle.

### Accueil

<p align="center">
  <img src="docs/screenshots/home.png" width="300" alt="Accueil : la journée comme la course de la lumière, avec les check-ins de 10:10, 14:30 et 18:40, la semaine et la dernière nuit">
</p>

### Fonctionnalités principales

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/mood-tracking.png" width="240" alt="Check-in : humeur, énergie, stress et irritabilité sur des échelles de 0 à 10"><br><b>Check-in quotidien</b></td>
    <td align="center" width="33%"><img src="docs/screenshots/analytics.png" width="240" alt="Analyse : courbes d'évolution de l'humeur, de l'énergie et du sommeil sur 30 jours"><br><b>Analyse et tendances</b></td>
    <td align="center" width="33%"><img src="docs/screenshots/sleep-tracking.png" width="240" alt="Sommeil : barres de coucher et de réveil des 7 dernières nuits et statistiques"><br><b>Suivi du sommeil</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/journal.png" width="240" alt="Journal : entrées datées avec étiquettes, émotions et recherche"><br><b>Journal personnel chiffré</b></td>
    <td align="center"><img src="docs/screenshots/exercises.png" width="240" alt="Pratiques apaisantes : respiration, ancrage, méditation, relaxation"><br><b>Exercices guidés</b></td>
    <td align="center"><img src="docs/screenshots/emergency.png" width="240" alt="Urgence : bouton Appeler le SAMU 190 en Tunisie, autres numéros vérifiés"><br><b>Urgence : appeler le SAMU</b></td>
  </tr>
</table>

### Version web (ordinateur)

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/web/home.png" alt="Accueil sur ordinateur"><br><b>Accueil</b></td>
    <td align="center" width="50%"><img src="docs/screenshots/web/analytics.png" alt="Analyse sur ordinateur"><br><b>Analyse et tendances</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/web/mood-tracking.png" alt="Check-in sur ordinateur"><br><b>Check-in quotidien</b></td>
    <td align="center"><img src="docs/screenshots/web/sleep-tracking.png" alt="Sommeil sur ordinateur"><br><b>Suivi du sommeil</b></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/web/journal.png" alt="Journal sur ordinateur"><br><b>Journal personnel</b></td>
    <td align="center"><img src="docs/screenshots/web/emergency.png" alt="Urgence sur ordinateur"><br><b>Urgence : appeler le SAMU</b></td>
  </tr>
</table>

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
cd backend;  .venv\Scripts\ruff check app tests; .venv\Scripts\pytest -q   # 59 tests : auth, dimensions bipolaires, habitudes, plan de soutien, permissions inter-comptes, chiffrement + rotation des clés, analyses, PDF, migrations…
cd mobile;   npx tsc --noEmit; npx jest       # typecheck + 34 tests : parcours (connexion, check-in progressif, plan de soutien, vérification email), arc du jour, composants, client API, rappels
```

---

## État du produit

### ✅ Fonctionnalités terminées et vérifiées

| Module | Ce qui fonctionne | Vérification |
|---|---|---|
| **Onboarding** | 4 écrans (accompagnement, check-in multidimensionnel, habitudes, confidentialité) illustrés par l'arc du jour (marqué « Exemple »), consentements explicites horodatés | App (aperçu web) |
| **Authentification** | Inscription, connexion, déconnexion (1 appareil / tous), rotation des refresh tokens avec détection de rejeu, verrouillage après 5 échecs **sans révéler l'existence du compte**, réinitialisation et changement du mot de passe, vérification de l'email par code (haché, 30 min, 5 essais), sessions révocables, suppression du compte | Tests pytest + Jest + app |
| **Aujourd'hui** | Salutation, **arc du jour** (check-ins posés sur la course de la journée, regroupés quand ils sont proches), phrase descriptive, check-in en un geste, semaine en 7 carreaux (jour vide en pointillé), dernière nuit comparée à l'habitude, journal, pratique suggérée (raison affichée), prochain rappel, accès « Aide » | Tests + app |
| **Check-in** | Express par défaut (humeur + énergie, 2 gestes), « Ajouter des détails » à la demande : dimensions choisies dans les préférences parmi stress, anxiété, irritabilité, agitation, motivation, activité, impulsivité ; émotions, facteurs, note chiffrée ; échelle à toucher ou glisser, réglable au lecteur d'écran ; plusieurs check-ins par jour, modification, suppression | Tests (backend + parcours Jest) + app |
| **Sommeil** | Coucher/réveil, durée calculée, qualité, réveils, commentaire chiffré ; **nuits placées sur un vrai axe horaire** (régularité visible), statistiques 1/7/30 jours, comparaison à la durée habituelle | Tests |
| **Historique** | Check-ins par jour (dimensions en clair, tampons « modifié » / « note ») et nuits | App |
| **Journal** | Liste chronologique sobre, recherche, tags, lien vers un check-in, **titre et contenu chiffrés au repos**, jamais journalisés | Tests + app |
| **Analyse** | **Par rapport à tes habitudes** (7 derniers jours vs 28 précédents, seuils de données, formulations descriptives), observations avec « sur quoi c'est basé ? », courbes avec choix des dimensions (3 max), comparaison à la période précédente, sommeil, semaine par semaine, 14/30/90 j, **aucune conclusion sous 7 jours**, indicateurs masquables | Tests + app |
| **Soutien** | « Besoin d'aide maintenant » (contacts vérifiés uniquement, aucun numéro inventé), **plan de soutien personnel chiffré** (signes à surveiller, ce qui aide, personnes de confiance, convenu avec le soignant, mots pour soi), pratiques, articles | Tests + app |
| **Pratiques** | 8 pratiques guidées, lecteur avec cercle de respiration (statique si animations réduites), suivi des séances | Tests |
| **Ressources** | 7 articles sourcés, recentrés sur le spectre bipolaire, affichés « en attente de validation clinique », CRUD admin | Tests |
| **Rappels / Rapports / Confidentialité** | Fonctionnement inchangé, réintégrés dans le nouveau design (Réglages) | Tests |

### 💬 Mon assistant (nouveau)

Espace de discussion de soutien émotionnel (onglet « Parler ») : conversations chiffrées, suggestions pour commencer, exercices proposés, contrôle de crise avant toute réponse (SAMU du pays), données MoodBalance partagées seulement avec consentement par catégorie. **Aujourd'hui en mode démonstration** (réponses simulées, clairement étiquetées) ; une vraie IA se branche par configuration, sans rien reconstruire. Détails : [docs/ASSISTANT.md](docs/ASSISTANT.md).

### ⚠️ Limitations connues

- **Mode sombre** : non implémenté. Les couleurs passent par des rôles (`colors.*`) prêts à recevoir un second thème.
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
| **Numéros d'urgence** : Tunisie (SAMU 190, Protection civile 198, Police 197) et France vérifiés le 2026-11-27 ; confirmer la Tunisie auprès du ministère de la Santé / Protection civile, ajouter d'autres pays uniquement depuis une source officielle | `backend/app/content/crisis_resources.json`, [docs/SOS.md](docs/SOS.md) |
| **SMS des alertes SOS** (sans fournisseur, les alertes échouent honnêtement) et `SOS_WEBHOOK_SECRET` | `TWILIO_*`, `PUBLIC_BASE_URL` |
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
