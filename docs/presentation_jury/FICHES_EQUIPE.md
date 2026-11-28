# Fiches individuelles

Chaque fiche contient : **mission · points à maîtriser · questions probables · termes à comprendre · erreurs à
éviter · checklist**. Les scripts oraux sont dans [REPARTITION_EQUIPE.md](REPARTITION_EQUIPE.md) et
[DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md) ; les réponses détaillées dans [QUESTIONS_JURY.md](QUESTIONS_JURY.md).

## Le socle commun (les 5 membres doivent le savoir sans notes)

1. **La phrase :** « Se comprendre avant la crise, en parler mieux avec son soignant. »
2. **Ce que c'est :** une app mobile d'auto-observation (humeur, énergie, sommeil, journal) pour le spectre bipolaire,
   née de la cyclothymie.
3. **Ce que ce n'est pas :** ni diagnostic, ni détection d'épisode, ni service d'urgence, ni thérapeute.
4. **Les chiffres :** 82 tests backend · 61 tests mobiles · 25 tables · 8 pratiques · 7 articles (non validés) ·
   seuil de 7 jours · comparaison 7 j vs 28 j · jeton d'accès 15 min · verrouillage après 5 échecs.
5. **La stack :** Expo / React Native / TypeScript → API FastAPI (Python) → base SQL (SQLite testé, PostgreSQL prévu).
6. **La sécurité en une phrase :** mots de passe Argon2id, journal chiffré, chaque utilisateur ne voit que ses données.
7. **L'IA en une phrase :** « Nous décidons, l'IA accélère, les tests vérifient » — Claude Code a écrit l'essentiel du
   code à partir de nos cahiers des charges.
8. **Les 4 limites :** pas de validation clinique · pas testé sur téléphone réel · PostgreSQL/CI non exécutés ·
   cadre juridique à valider.
9. **En cas de crise :** SAMU 190 en premier, hors ligne, la personne appelle elle-même.
10. **« Mon assistant » (onglet « Parler », mode démo) :** espace de parole ; mode démo = réponses scriptées, **pas une IA** ;
    mode Claude écrit, jamais activé ; un message de danger reçoit un **texte fixe + SAMU, sans IA** ; ne voit que les
    données que la personne autorise. Ne pas confondre avec Claude Code (outil de développement).

---

## AMIR CHAIBI — Ouverture et stratégie (00:00 – 03:00)

**Mission :** donner en 3 minutes la première impression : un vrai problème humain, une équipe lucide, une solution
claire. Puis, pendant les questions, **répartir la parole** et traiter les questions stratégiques.

**Points à maîtriser**
- L'accroche « Comment s'est passée votre semaine ? » : silence de 2 s avant, regarder le jury, pas l'écran.
- Différence bipolaire I / II / cyclothymie (critères de base, « selon le DSM-5 »).
- L'histoire du projet : partis de la cyclothymie → élargi au spectre bipolaire. Pourquoi.
- Les 3 verbes : Observer · Comprendre · Partager.
- Les 6 arguments différenciants ([STRATEGIE_PRESENTATION.md](STRATEGIE_PRESENTATION.md#4-les-6-arguments-différenciants-prouvables-pendant-la-démo)).
- La faiblesse principale (validation terrain) et la réponse « pourquoi nous ».

**Questions probables :** A1–A7, F1, F2, P1, P9, P11.

**Termes à comprendre :** spectre bipolaire, manie, hypomanie, épisode dépressif caractérisé, cyclothymie,
auto-observation (*self-monitoring*), MVP, positionnement, dispositif médical.

**Erreurs à éviter**
- Ouvrir par « Bonjour, nous allons vous présenter notre projet qui s'appelle… » → ouvrir par la question.
- Afficher un chiffre de prévalence non relu dans la source.
- « Une application pour diagnostiquer / détecter… »
- Dépasser 3:00 : tout le reste de l'équipe en pâtit.
- Pendant les questions : répondre à tout soi-même. Votre rôle est de **distribuer**.

**Checklist**
- [ ] Script dit 10 fois à voix haute, chronométré entre 2:50 et 3:00
- [ ] Accroche connue mot pour mot, transition « Ghofran, à toi » connue mot pour mot
- [ ] Les 2 chiffres de santé publique relus dans la source (ou retirés)
- [ ] Capable d'expliquer cyclothymie vs bipolaire en 30 s sans notes
- [ ] Tableau « qui répond à quoi » mémorisé
- [ ] Réponses P1, P9 et P11 répétées devant l'équipe

---

## GHOFRAN HSAIRI — Produit et démonstration (03:00 – 06:00, pilote jusqu'à 09:00)

**Mission :** faire **voir** que le produit fonctionne. Pilote unique de l'appareil de 03:00 à 09:00.

**Points à maîtriser**
- L'enchaînement exact des écrans et des gestes ([DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md)).
- Le moment-clé : le nouveau point qui apparaît sur l'arc du jour → prendre 3 secondes, le montrer.
- Les dimensions du check-in et pourquoi elles comptent dans le spectre bipolaire.
- Les limites du mode web (rechargement = déconnexion, pas de notifications, PDF dans le navigateur, ne pas cliquer `tel:`).
- La préparation technique (base de démo neuve, lancement API + app, connexion).
- Le plan de secours et la phrase de bascule.

**Questions probables :** B1, B2, B4, B7, B10, B12, B13, P13.

**Termes à comprendre :** check-in, check-in express / détaillé, arc du jour, aperçu web, *development build*,
Expo Go, accessibilité (WCAG, lecteur d'écran, cible tactile), mouvement réduit.

**Erreurs à éviter**
- Expliquer chaque bouton : montrer **la valeur**, pas le menu.
- Lire l'écran à voix haute.
- Taper un long texte en direct (préparer une note courte : « Réunion difficile, fatiguée »).
- Recharger la page, cliquer sur « Appeler le SAMU » sur l'ordinateur.
- Dire « ça marche aussi parfaitement sur Android » (non testé).

**Checklist**
- [ ] Démo complète (6 min avec Amine) répétée 5 fois au chronomètre
- [ ] Gestes répétés jusqu'à ne plus regarder ses mains
- [ ] Sait relancer l'API et l'app seule, et se reconnecter en 15 s
- [ ] Sait lancer la vidéo de secours en 5 s
- [ ] A vérifié la lisibilité depuis le fond de la salle
- [ ] A utilisé l'app elle-même au moins 3 jours (ressentir le produit)

---

## AMINE LADJIMI — Données, analyses et valeur ajoutée (06:00 – 09:00)

**Mission :** montrer ce que les données deviennent, et convaincre de la **prudence scientifique** de l'approche.
Narrateur pendant que Ghofran manipule.

**Points à maîtriser**
- « Par rapport à tes habitudes » : 7 derniers jours vs 28 précédents ; minimum 4 jours récents et 10 jours de référence.
- Seuils : 7 jours pour les tendances, 7 paires sommeil/humeur, 4 occurrences pour un facteur.
- « Sur quoi c'est basé ? » : `basis` (chiffres) et `caution` (limites).
- Corrélation ≠ causalité, avec un exemple simple (« sommeil court et humeur basse le même jour : l'un ne cause pas forcément l'autre »).
- Le sommeil sur axe horaire et pourquoi la régularité compte.
- Les 8 pratiques, les 7 articles **non validés**, les sources (NHS, NIMH, OMS).
- Le PDF : sections au choix, notes privées seulement si cochées, généré à la demande.

**Questions probables :** B3, B5, B6, B8, B9, C8, C9, E9, G1, P2, P4, P14.

**Termes à comprendre :** moyenne, médiane, écart-type, corrélation de Pearson, seuil de données, statistique
descriptive vs prédictive, biais, faux positif, données synthétiques.

**Erreurs à éviter**
- Dire « l'IA analyse ton humeur » ou « l'algorithme détecte » : ce sont des statistiques descriptives.
- Présenter les courbes de démo comme réelles : ce sont des données générées (formule sinus + aléatoire).
- Dire que 7 jours est un seuil « prouvé scientifiquement ».
- Dire que les articles sont « validés ».

**Checklist**
- [ ] Sait expliquer la corrélation de Pearson à un non-technicien en 20 s
- [ ] Connaît les constantes de `backend/app/services/analytics_service.py` (lignes 21–40) et peut les montrer
- [ ] A ouvert un PDF généré et sait ce qu'il contient
- [ ] Narration synchronisée avec Ghofran sans se retourner vers l'écran à chaque phrase
- [ ] Réponses P2, P4, P14 répétées

---

## KAROUI YASSINE — Architecture, sécurité, tests, IA (09:00 – 12:00)

**Mission :** prouver la solidité technique et assumer la méthode de développement avec l'IA. Gardien du temps
pendant les 9 premières minutes.

**Points à maîtriser**
- Schéma : App Expo ⇄ (HTTPS/JSON + jeton) ⇄ API FastAPI (routes → services → dépôts) ⇄ base SQL.
- Authentification : Argon2id, JWT d'accès 15 min, refresh 30 j opaque haché à usage unique, détection de rejeu,
  verrouillage 15 min après 5 échecs, réponse identique (anti-énumération), 10 req/min/IP sur `/auth`.
- Isolation : `OwnedRepository` (`backend/app/repositories/base.py`), 404 sur la donnée d'autrui, UUID.
- Chiffrement : Fernet (AES-128-CBC + HMAC-SHA256), colonnes `EncryptedText`, clé hors base, rotation MultiFernet ;
  **limite :** pas de bout en bout.
- Logs : jamais de corps, d'IP, de jeton ni de query string ; l'histoire de la fuite uvicorn corrigée (bon exemple).
- Tests : 82 + 61, ce qu'ils couvrent, comment les lancer.
- PostgreSQL, Docker, CI : **écrits, jamais exécutés**.
- Passage à l'échelle : API sans état, plusieurs instances, Redis, PostgreSQL géré, index — **aucun test de charge**.
- La méthode IA : ligne de vérité ([CONTRIBUTIONS_DEVELOPPEMENT.md](CONTRIBUTIONS_DEVELOPPEMENT.md)).

**Questions probables :** D1–D15, E1–E6, E8, E10, F3, F5, G3, G6, G8, G10, P5, P7, P8.

**Assistant (à maîtriser en plus) :** `services/assistant/` — `service.py` (ordre : enregistrer chiffré → contrôle de
crise → contexte consenti → fournisseur), `safety.py` (niveaux none/concern/crisis), `providers.py` (demo / anthropic),
`context.py` (catégories). Savoir dire ce qui manque : mode Claude jamais exécuté, relecture clinique, cadre juridique, commit.

**Termes à comprendre :** API REST, endpoint, JSON, ORM, migration, JWT, refresh token, hachage vs chiffrement,
sel, Argon2id, AES, HMAC, rotation de clé, CORS, HSTS, rate limiting, énumération de comptes, attaque par rejeu,
injection SQL (et pourquoi l'ORM la prévient), CI/CD, conteneur Docker, test unitaire / d'intégration / de parcours.

**Erreurs à éviter**
- Jargon sans traduction : toujours une phrase « en clair » après un terme technique.
- « 100 % sécurisé », « inviolable », « chiffrement de bout en bout ».
- « Ça tourne sur PostgreSQL », « la CI est verte ».
- Minimiser l'usage de l'IA ou se montrer défensif.

**Checklist**
- [ ] Sait lancer les tests en direct et lire le résultat
- [ ] Sait ouvrir `http://localhost:8000/docs` et montrer une route
- [ ] Sait montrer `OwnedRepository` et une colonne `EncryptedText` dans le code en < 30 s
- [ ] **A fait une modification simple lui-même** (ex. changer `MIN_DAYS_FOR_TRENDS` dans `analytics_service.py`,
      relancer les tests, voir ce qui casse, annuler) — pour pouvoir répondre honnêtement à E6
- [ ] Explique hachage vs chiffrement à un non-technicien en 20 s
- [ ] Réponses E1, E3, E4, P5, P8 répétées devant l'équipe

---

## IMENE MANNAI — Impact, éthique, limites, conclusion (12:00 – 14:30)

**Mission :** donner le sens humain, montrer la responsabilité de l'équipe, annoncer les limites avant le jury et
terminer sur une image forte. Responsable du plan de secours pendant la démo.

**Points à maîtriser**
- Ce que l'app ne fait jamais (`docs/ETHICS.md`) : diagnostic, prédiction, conseil de traitement, simulation de
  thérapeute, comparaison aux autres, numéro inventé, détection automatique de crise.
- Le parcours d'urgence (`docs/SOS.md`) : SAMU 190 en premier, hors ligne, composeur pré-rempli, la personne appelle ;
  proches prévenus seulement s'ils ont accepté ; SMS non configurés ; numéros tunisiens à confirmer officiellement.
- Les limitations et la feuille de route ([LIMITATIONS_ET_PERSPECTIVES.md](LIMITATIONS_ET_PERSPECTIVES.md)).
- Le cadre légal : données de santé ; Tunisie : loi organique 2004-63, INPDP ; UE : RGPD art. 9, AIPD ;
  dispositif médical : règlement (UE) 2017/745 — pourquoi MoodBalance reste en dehors.
- La mesure d'impact : étude pilote, indicateurs (usage sans pression, compréhension, utilité perçue par le soignant).

**Questions probables :** A7, B11, C1–C7, F4, F6, F7, F8, G1, G2, G4, G5, G7, P3, P6, P10, P12.

**Assistant (à maîtriser en plus) :** les 4 tensions éthiques listées dans
[STRATEGIE_PRESENTATION.md](STRATEGIE_PRESENTATION.md#tensions-éthiques-à-résoudre-le-jury-exigeant-les-verra) et la
réponse G4 (message de détresse) mot pour mot.

**Termes à comprendre :** prévention primaire/secondaire, psychoéducation, alliance thérapeutique, consentement
explicite, AIPD, INPDP, dispositif médical, étude pilote, comité d'éthique, stigmatisation.

**Erreurs à éviter**
- Présenter les limites comme des excuses : les présenter comme **un plan**.
- « L'app sauve des vies », « l'app prévient le suicide » : aucune preuve.
- Promettre des dates de lancement ou des partenariats.
- Une conclusion qui résume tout : une seule phrase forte suffit.

**Checklist**
- [ ] Script de 2:30 dit 10 fois, jamais au-delà de 2:45
- [ ] Phrase finale connue mot pour mot
- [ ] Réponse P3 (crise suicidaire) répétée jusqu'à être calme et précise
- [ ] Vidéo et captures de secours prêtes sur un second appareil, testées
- [ ] Connaît les 4 étapes avant un lancement et les 3 mois de P10

---

## Le binôme de secours (si un membre est absent)

| Absent | Remplaçant | Pourquoi |
|---|---|---|
| Amir | Imene | Toutes deux sur le sens et le problème |
| Ghofran | Amine | Déjà présent dans la démo |
| Amine | Ghofran | Pilote déjà les mêmes écrans |
| Yassine | Amine | Connaît le plus de mécanismes techniques après Yassine |
| Imene | Amir | Porte déjà la vision et la stratégie |

Chaque remplaçant lit et répète **une fois** le script de son binôme pendant la séance 4 du plan d'entraînement.
