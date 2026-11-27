# Sécurité, confidentialité et conformité

Les données de MoodBalance (humeur, sommeil, journal) sont des **données de santé** au sens du RGPD
(art. 9) et des **données sensibles** au sens de la loi tunisienne. Elles sont traitées comme telles.

## Mesures techniques implémentées

| Domaine | Mesure | Code |
|---|---|---|
| Mots de passe | Argon2id (paramètres OWASP par défaut), re-hachage automatique, politique 10 car. + casse + chiffre | `core/security.py`, `schemas/auth.py` |
| Comptes | Verrouillage 15 min après 5 échecs, réponses identiques pour email inconnu, mauvais mot de passe et compte verrouillé avec mauvais mot de passe (anti-énumération, coût Argon2 constant) ; seul le titulaire du bon mot de passe apprend le verrouillage (423) | `services/auth_service.py` |
| Jetons | JWT d'accès 15 min liés à une session ; refresh tokens opaques **stockés hachés**, à usage unique (rotation) ; rejeu d'un jeton révoqué ⇒ révocation de toutes les sessions ; déconnexion effective immédiatement | `auth_service.py`, `api/deps.py` |
| Réinitialisation | Jeton aléatoire 384 bits, haché, 30 min, usage unique, révoque toutes les sessions | `auth_service.py` |
| Vérification d'email | Code à 6 chiffres haché (lié à l'utilisateur), 30 min, 5 essais puis invalidé, anciens codes invalidés à chaque envoi, comparaison à temps constant | `auth_service.py` |
| Autorisation | Toute ressource privée passe par `OwnedRepository` (filtre `user_id`) ; 404 sur les données d'autrui ; rôle admin pour les contenus | `repositories/base.py` |
| Chiffrement au repos | Journal (titre + contenu), notes d'humeur, commentaires de sommeil, plan de soutien (5 champs) chiffrés (Fernet : AES-128-CBC + HMAC-SHA256) avec une clé distincte de la base | `db/base.py` |
| Chiffrement en transit | HTTPS obligatoire derrière le reverse proxy ; HSTS envoyé par l'API | `core/logging.py` |
| Validation | Pydantic strict : bornes, longueurs, fuseaux horaires, dates futures refusées | `schemas/` |
| Limitation de débit | 10 req/min/IP sur `/auth/*` (Redis requis dès plus d'un worker ou d'une instance) | `core/rate_limit.py` |
| Journalisation | Méthode, route (identifiants masqués), statut, durée — **jamais** de corps, query string, IP, jeton ni contenu ; le journal d'accès natif d'uvicorn (qui contient l'URL complète et l'IP) est neutralisé (`--no-access-log` + filtre applicatif) ; écho SQL désactivé ; Sentry sans PII | `core/logging.py` |
| Mobile | Jetons dans Keychain/Keystore (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) ; cache effacé à la déconnexion ; PDF/exports dans le cache de l'app puis feuille de partage | `state/auth.ts` |
| Sauvegardes | `pg_dump` quotidien chiffré AES-256 (GnuPG), rétention 30 jours, refus d'écrire une sauvegarde non chiffrée | `infra/backup/backup.sh` |
| Docs API | `/docs`, `/redoc`, `/openapi.json` désactivés en production | `main.py` |

Tests de sécurité automatisés : accès inter-comptes sur chaque ressource, jetons forgés/expirés,
sessions expirées, rotation et rejeu, verrouillage, chiffrement effectif en base, absence du contenu
du journal dans les logs, suppression de compte en cascade (voir `backend/tests/`).

## Droits des personnes

| Droit | Implémentation |
|---|---|
| Information / consentement explicite (RGPD art. 7 et 9.2.a) | Écran de consentement à l'inscription ; `consent_records` horodatés et versionnés, append-only |
| Accès & portabilité (art. 15, 20) | `GET /me/export` — JSON complet, depuis l'app |
| Rectification (art. 16) | Modification de toutes les entrées et du profil |
| Effacement (art. 17) | `DELETE /me` — suppression immédiate et en cascade ; sauvegardes purgées sous 30 jours |
| Minimisation (art. 5) | Seuls email, prénom/pseudo et fuseau sont demandés ; aucune géolocalisation, aucun identifiant publicitaire |
| Non-vente, pas d'entraînement de modèles | Engagement produit ; aucune dépendance d'analytics tierce dans l'app |

## Cadre légal à finaliser (hors code)

> Ces points nécessitent un avis juridique qualifié ; ils sont listés pour guider le travail, pas comme conseil juridique.

**Tunisie** — Loi organique n° 2004-63 du 27 juillet 2004 relative à la protection des données à
caractère personnel ; autorité : **INPDP** (Instance Nationale de Protection des Données Personnelles).
Les données de santé y font l'objet d'un régime renforcé (autorisation préalable de l'INPDP à vérifier
avec un juriste). Vérifier aussi les règles de transfert hors de Tunisie selon l'hébergeur choisi.
Un projet de réforme alignée sur le RGPD est en discussion : suivre son évolution.

**Union européenne (si utilisateurs dans l'UE)** — RGPD : base légale = consentement explicite (art. 9.2.a) ;
**AIPD obligatoire** (données de santé à grande échelle, personnes vulnérables) ; registre des traitements ;
DPO probablement requis ; hébergement de données de santé : en France, certification **HDS** exigée
pour l'hébergeur ; contrats de sous-traitance (art. 28) avec hébergeur, SMTP, Sentry.

**Statut réglementaire** — MoodBalance est conçu pour rester hors du champ des dispositifs médicaux
(pas de diagnostic, pas de prédiction, pas de recommandation thérapeutique). Toute évolution vers de la
détection d'épisodes ou des recommandations personnalisées de soin devrait être réévaluée au regard du
règlement (UE) 2017/745 sur les dispositifs médicaux.

## Rotation de la clé de chiffrement

`DATA_ENCRYPTION_KEY` doit être conservée dans un gestionnaire de secrets avec sauvegarde.
Elle accepte plusieurs clés séparées par des virgules (MultiFernet) : la première chiffre, toutes déchiffrent.

1. Générer une nouvelle clé, définir `DATA_ENCRYPTION_KEY="NOUVELLE,ANCIENNE"` et redémarrer l'API.
2. Lancer `python -m app.maintenance rotate-encryption-key` : chaque colonne chiffrée est re-chiffrée
   sous la nouvelle clé, par lots, au niveau du texte chiffré (le texte clair ne quitte pas la couche crypto).
3. Définir `DATA_ENCRYPTION_KEY="NOUVELLE"` et redémarrer. Conserver l'ancienne clé (hors ligne) tant que
   des sauvegardes antérieures à l'étape 2 existent (30 jours).

Testé par `tests/test_encryption_rotation.py`.
