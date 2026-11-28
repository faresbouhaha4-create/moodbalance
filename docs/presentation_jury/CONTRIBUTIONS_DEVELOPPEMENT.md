# Contributions et historique du développement

> **Sources utilisées pour ce document (vérifiables) :** historique Git (2 commits), transcriptions des sessions
> Claude Code du projet (dossier local `~/.claude/projects/`), dates des fichiers, code, tests et documentation.
> **Ce qui n'est pas vérifiable :** qui, parmi les cinq membres, a rédigé chaque cahier des charges, pris chaque
> décision ou testé chaque écran. Les deux commits sont signés « MoodBalance Team » et les sessions Claude Code ont été
> menées depuis un seul poste. **Aucune contribution individuelle n'est donc attribuée dans ce document.** Chaque membre
> complètera lui-même la section 5 avec ce qu'il a réellement fait.

---

## 1. Ce que montrent honnêtement les traces

| Fait vérifié | Source |
|---|---|
| Le dossier était **vide** au départ | Bilan de la 1re session Claude Code ; aucun historique antérieur |
| Toute l'implémentation a été produite lors de sessions Claude Code le **27/11/2026, d'environ 20 h 40 à 0 h 20** (heure de Tunis) | Horodatages des transcriptions |
| Chaque étape a été déclenchée par un **cahier des charges rédigé côté équipe** (prompts longs et structurés, en français) | Transcriptions |
| Le code, les tests et la documentation technique ont été **écrits par Claude Code** | Transcriptions (outils d'écriture de fichiers et d'exécution de tests) |
| Les grandes orientations sont venues de l'équipe : cible, interdits éthiques, élargissement au spectre bipolaire, ajout du SAMU tunisien | Contenu des cahiers des charges |
| 2 commits : `ab3f10b` (27/11, 22 h 29, `main`) et `7ec1b72` (28/11, 0 h 21, branche `feat/sos-samu-and-app-preview`) | `git log --all` |
| Aucun dépôt distant : rien n'a été publié sur GitHub, la CI n'a jamais tourné | `git remote -v` vide |

**Formulation honnête à utiliser devant le jury :**

> « MoodBalance est un projet conçu et piloté par notre équipe. Nous avons défini le problème, la cible, les
> fonctionnalités, les règles éthiques et la direction visuelle, rédigé des cahiers des charges détaillés et vérifié
> les résultats. Nous avons utilisé Claude Code, un assistant de développement par IA, qui a écrit la majeure partie du
> code, des tests et de la documentation technique à partir de ces spécifications. Notre règle : nous décidons, l'IA
> accélère, les tests vérifient. »

À ne **jamais** dire : « nous avons codé l'application nous-mêmes » ; « l'IA n'a servi qu'à corriger quelques bugs » ;
« des mois de développement ». À ne pas dire non plus : « l'IA a tout fait » — la conception, les choix et la
responsabilité sont ceux de l'équipe.

---

## 2. Répartition des rôles : équipe / Claude Code

| Nature du travail | Équipe | Claude Code (IA) |
|---|---|---|
| Choix du problème (cyclothymie) et de la cible | ✅ Décision | — |
| Élargissement au spectre bipolaire (types I, II, cyclothymie) | ✅ Décision (2e cahier des charges) | Mise en œuvre dans le code et les contenus |
| Cahiers des charges (fonctionnalités, exigences qualité, interdits) | ✅ Rédaction *(outils utilisés pour les rédiger : non vérifiable)* | — |
| Ajout du SAMU tunisien (190, 198, 197) et du parcours d'urgence | ✅ Demande explicite | Conception détaillée, code, tests, recherche des sources |
| Architecture (FastAPI, Expo, couches, 25 tables) | Exigences : stack imposée, sécurité, RGPD | ✅ Conception détaillée et implémentation |
| Code backend et mobile | — | ✅ Écrit par l'IA |
| Tests automatisés (82 + 61) | Exigence de tests | ✅ Écrits et exécutés par l'IA |
| Direction visuelle « Lumière de fin d'après-midi » | Choix parmi des propositions *(qui a choisi : non vérifiable)* | ✅ Propositions (`.impeccable/mocks/`) et implémentation |
| Documentation technique (`docs/`) | Relecture *(à confirmer par l'équipe)* | ✅ Rédaction |
| Vérification dans l'app (aperçu web) | À confirmer par l'équipe | ✅ Parcours vérifiés par l'IA dans un navigateur automatisé |
| Captures d'écran `docs/screenshots/` | — | ✅ Prises par l'IA (compte fictif) |
| Préparation de cette soutenance | Commande, répétitions, prise de parole | Rédaction de ce dossier |

> **Point d'attention :** les vérifications « dans l'app » documentées dans les traces ont été faites par Claude Code
> dans un navigateur automatisé. **Avant la soutenance, chaque membre doit avoir lui-même utilisé l'application** et
> relancé les tests au moins une fois (voir [PLAN_ENTRAINEMENT.md](PLAN_ENTRAINEMENT.md), séance 1).

---

## 3. Historique étape par étape

Format : **Réalisé** · **Pourquoi** · **Comment** · **Technologies** · **Résultat** · **À savoir expliquer au jury**.

### Étape 0 — Conception et cahier des charges initial (avant le 27/11, 20 h 40)
- **Réalisé :** un cahier des charges complet « MoodBalance — Full product development », centré sur la cyclothymie :
  vision, problématique, mission, objectifs, positionnement non médical, exigences de qualité (« pas une maquette »).
- **Pourquoi :** une IA de développement ne produit un bon résultat qu'avec des exigences précises.
- **Comment :** rédaction par l'équipe *(détail et auteurs : non vérifiables)*.
- **Résultat :** la base de toutes les décisions suivantes.
- **À expliquer :** pourquoi la cyclothymie, pourquoi « jamais de diagnostic » dès le départ.

### Étape 1 — Architecture et socle (27/11, ~20 h 40 – 21 h 45) — *Claude Code*
- **Réalisé :** création du backend Python et de l'application Expo à partir d'un dossier vide, base de données,
  connexion app ↔ API.
- **Pourquoi :** un produit réellement fonctionnel, pas une maquette.
- **Comment :** architecture en couches côté serveur (routes → services → dépôts → modèles) ; app en Expo Router
  avec cache TanStack Query ; migrations Alembic.
- **Technologies :** Python, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, SQLite (dev) / PostgreSQL (prévu) ;
  TypeScript, Expo, React Native, Expo Router, TanStack Query, Zustand.
- **Résultat :** 42 tests backend et 22 tests mobiles réussis à la fin de l'étape ; parcours connexion → check-in →
  base → accueil → analyse vérifié dans l'aperçu web.
- **À expliquer :** le schéma à 3 blocs, le rôle de chaque couche, pourquoi SQLite en dev.

### Étape 2 — Authentification et sécurité — *Claude Code*
- **Réalisé :** inscription, connexion, rotation des jetons, verrouillage, réinitialisation du mot de passe, sessions
  révocables, isolation des données (`OwnedRepository`), limitation de débit, logs sans contenu.
- **Pourquoi :** données de santé = données sensibles (RGPD art. 9, loi tunisienne 2004-63).
- **Technologies :** Argon2id (`argon2-cffi`), JWT (`PyJWT`, HS256), jetons opaques hachés, Expo SecureStore.
- **Résultat :** tests d'accès inter-comptes sur chaque ressource, jetons forgés/expirés, rejeu.
- **À expliquer :** jeton d'accès 15 min + refresh à usage unique ; pourquoi 404 et pas 403 sur la donnée d'autrui.

### Étape 3 — Fonctionnalités de suivi — *Claude Code*
- **Réalisé :** check-in humeur (0–10) + énergie, stress, irritabilité, émotions, facteurs, note ; sommeil ; journal
  avec tags, recherche et lien vers un check-in ; rappels ; exercices ; articles ; rapports PDF ; export et
  suppression du compte.
- **Technologies :** ReportLab (PDF), notifications locales Expo, graphiques SVG maison (`react-native-svg`).
- **Résultat :** fonctionnel en aperçu web ; notifications et partage natif non testés sur téléphone.

### Étape 4 — Chiffrement des journaux — *Claude Code*
- **Réalisé :** type de colonne `EncryptedText` qui chiffre/déchiffre automatiquement le journal, les notes, les
  commentaires (et plus tard le plan de soutien).
- **Pourquoi :** qu'une fuite de la base seule ne révèle pas les contenus intimes.
- **Technologies :** `cryptography` — Fernet (AES-128-CBC + HMAC-SHA256), clé hors base.
- **Résultat :** test qui lit la base brute et vérifie l'absence de texte clair.
- **À expliquer :** la différence entre chiffrement au repos côté serveur et chiffrement de bout en bout.

### Étape 5 — Analyses prudentes — *Claude Code, règles fixées par l'équipe*
- **Réalisé :** statistiques descriptives, observations avec `basis` (chiffres) et `caution` (limites), seuils de
  7 jours, indicateurs masquables.
- **Pourquoi :** principe éthique « décrire, ne pas interpréter », exigé dans le cahier des charges.
- **Résultat :** `test_no_conclusion_without_enough_data`, `test_hidden_metrics_are_not_returned`, test anti-vocabulaire clinique.

### Étape 6 — Contenus : exercices et articles — *Claude Code*
- **Réalisé :** 8 pratiques guidées, 7 articles sourcés NHS / NIMH / OMS, au statut `pending_review`.
- **Pourquoi :** proposer des ressources fiables sans se substituer aux soignants.
- **Résultat :** contenus affichés « en attente de validation clinique » ; publication bloquée en production tant que
  non approuvés. **Aucune validation clinique réalisée.**

### Étape 7 — Correctifs et renforcement (27/11, ~21 h 45 – 22 h 10) — *Claude Code*
- **Réalisé :**
  - **fuite de confidentialité corrigée** : le journal d'accès natif d'uvicorn enregistrait les URL complètes
    (y compris les recherches dans le journal `?q=…`) et les adresses IP → désactivé à trois endroits + test ;
  - vérification de l'email par code à 6 chiffres haché ;
  - rotation de la clé de chiffrement (MultiFernet + commande de maintenance) ;
  - tests de parcours sur les vrais écrans (connexion, check-in, vérification email) ;
  - lint Python bloquant dans la CI.
- **Résultat :** 51 tests backend, 28 tests mobiles.
- **À expliquer :** **c'est un excellent exemple** de vérification : la garantie « jamais de contenu dans les logs »
  a été testée contre un vrai serveur et a révélé un vrai défaut.

### Étape 8 — CI GitHub et Docker — *Claude Code*
- **Réalisé :** `.github/workflows/ci.yml` (lint, tests SQLite, migrations et tests PostgreSQL, typecheck et tests
  mobiles, build Docker), `Dockerfile`, `docker-compose.yml` (Postgres, Redis, API, sauvegardes), script de sauvegarde
  chiffrée.
- **Résultat :** **écrit mais jamais exécuté** (pas de dépôt distant, pas de Docker sur la machine).

### Étape 9 — Premier commit Git (27/11, 22 h 29) — *Claude Code, à la demande de l'équipe*
- Commit `ab3f10b` « Initial MoodBalance codebase » sur `main`.

### Étape 10 — Refonte UX/UI et repositionnement bipolaire (27/11, ~22 h 20 – 0 h 15) — *décision équipe, réalisation Claude Code*
- **Réalisé :** l'équipe a rédigé un 2e cahier des charges : « refonte intégrale UX/UI, direction artistique premium »,
  pour des personnes vivant avec un **trouble bipolaire**, en refusant explicitement un rendu « template » ou « généré
  par IA ». Résultats :
  - nouvelles directions visuelles proposées (`.impeccable/mocks/`), choix de « Lumière de fin d'après-midi »
    (maison méditerranéenne à l'heure dorée), polices Bricolage Grotesque + Atkinson Hyperlegible ;
  - `PRODUCT.md` (cible, principes, contraintes) ;
  - nouvelle navigation : Aujourd'hui · Historique · Journal · Analyse · Soutien (depuis l'assistant : Aujourd'hui · Journal · Parler · Analyse · Soutien) ;
  - **arc du jour**, semaine en carreaux, nuits sur axe horaire ;
  - check-in express (2 gestes) + dimensions bipolaires facultatives (anxiété, agitation, motivation, activité,
    impulsivité) — migration Alembic dédiée ;
  - comparaison « par rapport à tes habitudes » (7 j vs 28 j) ;
  - **plan de soutien personnel chiffré** ;
  - relecture du design par un sous-agent, à partir de captures de l'aperçu web (limite notée : pas d'appareil réel).
- **À expliquer :** pourquoi pas de rouge/vert, pourquoi un check-in express, pourquoi l'énergie compte autant que
  l'humeur.

### Étape 11 — SOS / SAMU et parcours danger immédiat (27/11, ~23 h 35 – 0 h 20) — *demande équipe, réalisation Claude Code*
- **Réalisé :** à la demande de l'équipe (« contact direct du SAMU et des services d'urgence », Tunisie 190/198/197) :
  - bouton « Appeler le SAMU » qui ouvre le composeur (Android, iOS, web), sans jamais appeler à la place de la personne ;
  - numéros par pays avec source officielle et date (Tunisie via sites d'ambassades, France via service-public.gouv.fr) ;
  - copie embarquée pour le hors-ligne + test d'identité des deux fichiers ;
  - contacts de confiance avec consentement, alertes SMS (fournisseur Twilio **non configuré**), accusés de réception ;
  - 2 bugs corrigés : plantage de l'envoi d'une alerte à plusieurs personnes ; suivi d'alerte bloqué si l'horloge du
    téléphone est décalée.
- **Technologies :** `Linking` / `tel:`, migration Alembic SOS, Twilio (optionnel), tests Jest par plateforme.
- **Résultat :** 69 tests backend, 53 tests mobiles.

### Étape 12 — Captures d'écran et README (28/11, ~0 h 10) — *Claude Code*
- **Réalisé :** captures réelles mobile (1179×2556) et web (2880×1800) avec le compte fictif « Alex » ; section
  « Application Preview » du README ; corrections d'interface relevées pendant les captures (dates d'axe coupées,
  mise en page étirée sur ordinateur, « 190 » affiché deux fois).
- **Transparence :** pour la capture d'accueil, les check-ins de démo ont été décalés d'un jour dans la base de démo
  et l'horloge du navigateur réglée à 18 h 05 (mise en scène des données, pas de l'application).

### Étape 13 — Deuxième commit (28/11, 0 h 21) — *Claude Code*
- Commit `7ec1b72` sur la branche `feat/sos-samu-and-app-preview` (115 fichiers). **Non fusionné dans `main`, non publié.**

### Étape 14 bis — « Mon assistant », section IA de l'app (28/11, ~0 h 25 – 0 h 50) — *demande de l'équipe*
- **Réalisé (non commité) :** onglet central « Parler », écran de conversation, écran de consentement, et côté serveur : conversations chiffrées, fournisseur `demo` scripté et fournisseur
  `anthropic` (Claude), contrôle de crise déterministe avant tout modèle, consentement par catégorie de données,
  consignes système avec interdits, limite de 60 messages/heure, export RGPD, migration
  `20261128_8ef49a8efc8f_assistant_conversations`.
- **Qui :** demandé par l'équipe ; réalisé dans une session Claude Code parallèle (« Intégration SAMU et services
  d'urgence »). Qui a rédigé la demande : non vérifiable (à compléter en section 5).
- **Pourquoi :** offrir un espace de parole entre deux rendez-vous, avec la sécurité placée avant l'IA.
- **Technologies :** FastAPI, SQLAlchemy, `EncryptedText`, SDK `anthropic` (optionnel, non installé).
- **Résultat :** 13 tests backend + 8 tests mobiles dédiés ; tous les tests passent (82 + 61, vérifiés vers 0 h 50) ;
  doc `docs/ASSISTANT.md` ; mode Claude jamais exécuté. Les échecs temporaires vus pendant le développement
  (5 échecs, 12 erreurs) venaient d'un test non mis à jour et de deux sessions qui partageaient le même fichier de
  base de test.
- **À expliquer :** pourquoi le texte de crise est fixe et non généré ; le consentement par catégorie ; la différence
  entre Claude Code (outil de développement) et Claude dans l'app (fournisseur optionnel).

### Étape 14 — Préparation de la soutenance (28/11) — *Claude Code, à la demande de l'équipe*
- Audit du projet, relance des tests (69 + 53 avant l'assistant, 82 + 61 après, typecheck et lint OK) et rédaction de ce dossier.

---

## 4. Décisions techniques à savoir justifier

| Décision | Justification courte |
|---|---|
| FastAPI + Pydantic | Validation stricte des entrées, documentation OpenAPI automatique, Python lisible |
| Architecture en couches | Logique métier testable indépendamment des routes ; un seul endroit pour l'isolation des données |
| SQLAlchemy 2 + Alembic | ORM mature, migrations versionnées (4 migrations), compatible SQLite et PostgreSQL |
| UUID comme clés | Identifiants non devinables |
| Expo / React Native | Une base de code pour Android, iOS et web |
| TanStack Query | Cache et rafraîchissement automatique des écrans après enregistrement |
| Notifications **locales** | Aucun serveur de notification ne voit les rappels |
| Fernet / MultiFernet | Bibliothèque éprouvée, intégrité incluse, rotation de clé possible |
| Analyses par statistiques descriptives, sans IA | Explicable, vérifiable, hors champ des dispositifs médicaux |
| Assistant : contrôle de crise déterministe **avant** le modèle | Une réponse de crise ne doit jamais être improvisée par une IA |
| Assistant : fournisseur derrière une interface commune | Changer de modèle sans toucher à la sécurité ni au stockage ; mode démo sans aucun envoi externe |
| Assistant : consentement par catégorie, rien par défaut | Minimisation (RGPD art. 5) ; l'utilisateur voit ce qui a été utilisé |
| Seuil de 7 jours | Une semaine complète ; choix prudent à faire valider par des cliniciens |
| Pas de rouge/vert, pas de séries | Ne pas stigmatiser, ne pas pousser à « performer » |

---

## 5. Contributions individuelles (à compléter par chaque membre, avec preuves)

> Remplissez uniquement ce qui est **vrai** et que vous pourriez montrer (document, message, maquette, capture,
> prompt rédigé, test effectué). Laissez vide plutôt qu'inventer. Un jury peut demander « montrez-moi ».

| Membre | Ce que j'ai réellement fait | Preuve disponible |
|---|---|---|
| Amir Chaibi | | |
| Ghofran Hsairi | | |
| Amine Ladjimi | | |
| KAROUI Yassine | | |
| Imene Mannai | | |

---

## 6. Résultats vérifiables (à pouvoir montrer en direct)

| Preuve | Commande | Résultat attendu (28/11/2026) |
|---|---|---|
| Tests backend | `cd backend; .venv\Scripts\pytest -q` | `81 passed, 1 skipped` sur base isolée (82 avec le test de migration) |
| Lint backend | `cd backend; .venv\Scripts\ruff check app tests` | `All checks passed!` |
| Typage mobile | `cd mobile; npx tsc --noEmit` | aucune erreur |
| Tests mobiles | `cd mobile; npx jest` | `61 passed`, 8 suites |
| Documentation API | lancer l'API puis ouvrir `http://localhost:8000/docs` | liste interactive des routes |
| Historique Git | `git log --all --oneline` | 2 commits |
