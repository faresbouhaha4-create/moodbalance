# Stratégie de présentation — MoodBalance devant le jury

> Dossier de préparation interne à l'équipe. Toutes les affirmations ci-dessous ont été vérifiées dans le code,
> les tests et les fichiers du dépôt le 28/11/2026. Ce qui n'a pas pu être vérifié est signalé « ⚠️ à vérifier ».

---

## 0. Audit express : ce que le jury verra réellement

| Élément | État vérifié | Preuve |
|---|---|---|
| Backend Python (FastAPI, SQLAlchemy 2, Alembic, Pydantic v2) | Fonctionnel | `backend/app/` — 9 groupes de routes, 25 tables, 5 migrations |
| App mobile Expo SDK 58 (React Native, TypeScript, Expo Router) | Fonctionnelle en **aperçu web** | `mobile/src/app/` — 5 onglets (Aujourd'hui · Journal · Parler · Analyse · Soutien) + écrans modaux |
| Tests backend | **82 tests passent** (relancés le 28/11/2026 vers 0 h 50, SQLite, dont 13 pour l'assistant ; le test de migration est sauté sur base isolée et passe à part, 6/6) | `pytest -q` → `81 passed, 1 skipped` |
| **« Mon assistant »** (soutien émotionnel conversationnel) | **Fonctionnel en mode démo** (réponses scriptées, jamais présentées comme une IA) : onglet central « Parler », conversations, écran de consentement, sécurité de crise ; 13 tests backend + 8 tests mobiles ; doc `docs/ASSISTANT.md`. **Mode Claude écrit mais jamais exécuté** (SDK `anthropic` non installé, pas de clé). **Non commité** | `backend/app/services/assistant/`, `mobile/src/app/(tabs)/assistant.tsx` |
| Tests mobiles | **61 tests passent** (8 suites), typecheck TypeScript sans erreur | `npx jest` → `61 passed`, `tsc --noEmit` OK |
| Lint backend | OK | `ruff check` → `All checks passed!` |
| PostgreSQL | **Non validé** : configuré dans la CI et Docker, jamais exécuté | pas de dépôt distant Git, pas de Docker ni de PostgreSQL sur la machine |
| CI GitHub | **Écrite, jamais exécutée** | `.github/workflows/ci.yml` existe, `git remote -v` est vide |
| Téléphone Android / iPhone réel | **Non testé** | README, docs/SOS.md |
| Articles de santé | 7 brouillons `pending_review`, **non validés cliniquement** | `docs/CONTENT_REVIEW.md` |
| Numéros d'urgence Tunisie | 190 / 198 / 197, vérifiés via des **sites d'ambassades** (France, États-Unis), pas encore via le ministère tunisien | `crisis_resources.json` |

**Conclusion de l'audit :** MoodBalance est un **MVP fonctionnel et testé**, pas encore un produit commercialisable.
C'est exactement ce que nous devons dire au jury, avec fierté et précision.

> ⚠️ Avant la soutenance : le travail récent (SOS, plan de soutien, refonte, dimensions bipolaires) est commité sur
> la branche `feat/sos-samu-and-app-preview` (commit `7ec1b72`), **pas encore fusionné dans `main`**, et **rien n'est
> publié sur GitHub** (aucun dépôt distant). Si vous voulez montrer le dépôt ou la CI au jury, fusionnez et publiez
> **avant** le jour J, puis vérifiez que la CI passe réellement.

---

## 1. Le message central (à retenir par cœur par les 5 membres)

> **« MoodBalance aide les personnes vivant avec un trouble du spectre bipolaire à observer leur propre rythme —
> humeur, énergie, sommeil — en se comparant à elles-mêmes, jamais à une norme, et à arriver chez leur
> soignant avec des faits plutôt qu'avec des souvenirs. Sans diagnostic, sans jugement, avec des données chiffrées. »**

En une phrase courte (pour l'ouverture et la conclusion) :

> **« Se comprendre avant la crise, en parler mieux avec son soignant. »**

---

## 2. Point de vigilance n°1 : cyclothymie ou spectre bipolaire ?

Le projet a **démarré sur la cyclothymie** (premier cahier des charges, 27/11/2026) puis a été **élargi par l'équipe
au spectre bipolaire** (types I et II, cyclothymie) lors de la refonte. Le code actuel le reflète :
README, PRODUCT.md, article « Comprendre les troubles bipolaires ».

**Recommandation :** raconter cette évolution, c'est une force, pas une contradiction.

> « Nous sommes partis de la cyclothymie, une forme du spectre bipolaire souvent oubliée parce que ses variations
> sont moins spectaculaires. En travaillant, nous avons compris que les besoins — suivre humeur, énergie et sommeil
> et se comparer à soi-même — sont communs à tout le spectre. MoodBalance est donc pensé pour la cyclothymie et
> utile aux troubles bipolaires I et II. »

**Ne jamais** dire « une application pour la cyclothymie » sur une diapositive et montrer ensuite un article
« Comprendre les troubles bipolaires » sans l'avoir expliqué.

---

## 3. Positionnement

| MoodBalance n'est pas… | MoodBalance est… |
|---|---|
| un outil de diagnostic | un outil d'auto-observation |
| un détecteur d'épisodes | un miroir descriptif de ses propres données |
| un thérapeute virtuel | un support pour mieux parler à son soignant ; son futur assistant écoute et oriente, il ne soigne pas |
| un service d'urgence | une app qui renvoie **vers** les secours vérifiés |
| un journal d'humeur générique à une seule échelle | un check-in **multidimensionnel** pensé pour le spectre bipolaire |

---

## 4. Les 6 arguments différenciants (prouvables pendant la démo)

1. **Multidimensionnel, pas une simple humeur.** Humeur + énergie par défaut, et au choix stress, anxiété,
   irritabilité, agitation, motivation, activité, impulsivité. *Preuve : check-in « Ajouter des détails ».*
   Pourquoi c'est pertinent : dans le spectre bipolaire, l'énergie et le sommeil changent souvent avec l'humeur ;
   une seule échelle « content / triste » rate l'essentiel.
2. **Comparaison avec soi-même.** 7 derniers jours comparés aux 28 précédents, jamais à une moyenne de la population.
   *Preuve : écran Analyse → « Par rapport à tes habitudes ».*
3. **Prudence explicable.** Rien n'est conclu avant 7 jours de données ; chaque observation montre « sur quoi c'est
   basé » et rappelle qu'une corrélation n'est pas une cause. Un test automatisé interdit les mots « épisode »,
   « manie », « rechute » dans les textes générés. *Preuve : bouton « sur quoi c'est basé ? » + `test_insights.py`.*
4. **Conçu pour les jours difficiles.** Check-in express en 2 gestes, pas de séries, pas de badges, pas de rouge/vert.
   *Preuve : check-in en direct en moins de 10 secondes.*
5. **Confidentialité visible.** Journal, notes, commentaires et plan de soutien **chiffrés en base**, isolation
   stricte entre comptes, export et suppression du compte depuis l'app. *Preuve : tests de chiffrement et d'accès
   inter-comptes.*
6. **Un pont vers le soignant.** Résumé PDF dont l'utilisateur choisit le contenu (humeur, sommeil, tendances,
   facteurs, notes ou non). *Preuve : génération du PDF en démo.*

Bonus sécurité humaine : **écran d'urgence** avec le SAMU (190 en Tunisie) en premier, fonctionnel même hors ligne,
qui ouvre le composeur sans jamais appeler à la place de la personne.

---

## 4 bis. « Mon assistant » : la section IA, comment la présenter

### Ce qui existe réellement dans le code (vérifié le 28/11/2026, 0 h 31)

| Élément | Détail | Fichier |
|---|---|---|
| Conversations privées | Créer, lister, renommer, **supprimer définitivement** une conversation ; messages et titres **chiffrés** (`EncryptedText`) ; inclus dans l'export RGPD | `models/assistant.py`, `api/routes/assistant.py`, `export_service.py` |
| Deux fournisseurs interchangeables | **`demo`** (par défaut) : réponses **scriptées** par thèmes (sommeil, énergie haute, irritabilité, anxiété, tristesse, relations, travail), affichées comme « Mode démonstration… ne viennent pas d'une intelligence artificielle ». **`anthropic`** : Claude via le SDK officiel, si `ASSISTANT_PROVIDER=anthropic` et une clé API | `services/assistant/providers.py`, `core/config.py` |
| Contrôle de crise **avant** tout modèle | Règles déterministes (expressions régulières) sur chaque message : niveau `crisis` → **texte fixe** + numéro du SAMU du pays, **aucun modèle appelé** ; niveau `concern` → lien doux vers l'aide. Le texte dit « personne n'a été contacté » | `services/assistant/safety.py`, `service.py` |
| Consentement par catégorie | L'utilisateur choisit ce que l'assistant peut voir : humeur, tendances, sommeil, **extraits du journal** (3 dernières entrées, 280 caractères), exercices. Rien par défaut. Les catégories utilisées sont enregistrées sur chaque réponse | `services/assistant/context.py` |
| Consignes du modèle | Interdits : diagnostic, nommer un épisode, conseil de traitement, minimiser, prétendre avoir prévenu quelqu'un, inventer un numéro ; renvoi vers un professionnel | `services/assistant/prompts.py` |
| Limite d'usage | 60 messages par heure, message de pause bienveillant | `service.py` |

### Ce qui n'existe pas encore

- Le mode Claude n'a **jamais été exécuté** (SDK non installé, pas de clé, paramètres d'appel non vérifiés).
- Le travail de l'assistant **n'est pas commité** (branche `feat/sos-samu-and-app-preview`).
- `docs/ETHICS.md` n'a pas été mis à jour pour l'assistant (voir les tensions ci-dessous).
- Aucune relecture clinique du texte de crise ni des consignes (le code l'exige pourtant : « toute modification doit
  être relue par l'équipe clinique »).

### Recommandation de présentation

| Si, la veille du concours… | Alors |
|---|---|
| l'équipe l'a essayé elle-même et la démo a réussi en répétition (écran et tests : ✅ vérifiés le 28/11) | 30 s de démo **en mode démo**, en le disant : « réponses scriptées, pas encore l'IA » — et surtout montrer la **réponse de sécurité** à un message de détresse (texte fixe + SAMU). Voir [DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md) |
| sinon | **Ne pas le démontrer.** Le présenter en 20 s dans les perspectives (Imene) et en 15 s dans l'architecture (Yassine) comme « en mode démonstration » |

Dans tous les cas, **ne jamais** présenter le mode démo comme une IA, ni dire « notre IA détecte les crises ».

### Le message à tenir (5 membres)

> « Nous développons "Mon assistant", un espace de parole pour les moments où l'on a besoin de mettre des mots sur ce
> qu'on ressent. Il écoute, aide à prendre du recul et propose une pratique, mais il ne diagnostique pas et ne remplace
> personne. Sa règle de sécurité ne dépend pas de l'IA : si un message évoque un danger, ce n'est pas un modèle qui
> répond mais un texte fixe avec le numéro du SAMU. Et il ne voit de tes données que ce que tu as choisi de partager. »

### Deux « Claude » à ne pas confondre (le jury va mélanger)

| | Claude Code | Claude (API) dans « Mon assistant » |
|---|---|---|
| Rôle | Outil **de développement** utilisé par l'équipe pour écrire le code | Fournisseur **optionnel** de réponses dans l'app |
| Données des utilisateurs | N'en voit jamais (données fictives en développement) | Recevrait les messages et le contexte **consenti** si le mode est activé |
| État | Utilisé | Écrit, jamais activé |

### Tensions éthiques à résoudre (le jury exigeant les verra)

1. `docs/ETHICS.md` dit « aucune détection automatique de crise » et « aucune simulation de thérapeute ». L'assistant
   analyse les messages pour repérer une crise et converse avec empathie. **À clarifier dans ETHICS.md** : la détection
   ne porte que sur ce que la personne écrit à l'assistant, déclenche uniquement l'affichage d'aide, ne prévient
   personne ; l'assistant ne se présente jamais comme thérapeute.
2. `ETHICS.md` exige, pour une fonction IA, « consentement explicite dédié et cadre légal adapté » avant d'envoyer le
   journal à un tiers, et une **relecture par un professionnel de santé mentale avant production**. Le consentement
   par catégorie existe ; la relecture et le cadre légal non.
3. Le mode Claude enverrait des **données de santé à un prestataire hors de Tunisie** : point à traiter avec l'INPDP
   (transfert) et dans une AIPD.
4. Des règles par mots-clés **ne détectent pas tout** (fautes, arabe, dialecte, ironie) : c'est un filet, pas une
   garantie. Le dire.

---

## 5. Les trois qualités à démontrer (objectif du concours)

| Qualité | Comment la démontrer | Qui |
|---|---|---|
| Compréhension du problème humain | Histoire d'ouverture, différence cyclothymie / bipolaire, principe « décrire, ne pas interpréter » | Amir, Imene |
| Maîtrise du produit et de la technologie | Démo réelle, données qui se mettent à jour en direct, architecture et tests chiffrés | Ghofran, Amine, Yassine |
| Équipe capable de défendre ses choix | Limites assumées, usage honnête de l'IA, réponses croisées entre membres | Les 5 |

---

## 6. Structure de la soutenance (15:00 strictes, cible 14:30)

| Temps | Intervenant | Partie | Support |
|---|---|---|---|
| 00:00 – 03:00 | **Amir Chaibi** | Accroche, problématique, vision, solution, mission | Diapositives 1 à 5 |
| 03:00 – 06:00 | **Ghofran Hsairi** | Parcours utilisateur et **démo live** : accueil, check-in, journal | App en direct |
| 06:00 – 09:00 | **Amine Ladjimi** | Sommeil, analyses, pratiques, PDF — la valeur ajoutée | App en direct + 1 diapo |
| 09:00 – 12:00 | **KAROUI Yassine** | Architecture, sécurité, chiffrement, tests, rôle de l'IA | Diapositives 8 à 11 |
| 12:00 – 14:30 | **Imene Mannai** | Impact, prévention, éthique, limites, perspectives, conclusion | Diapositives 12 à 15 |
| 14:30 – 15:00 | — | Marge de sécurité | — |

Détails des transitions et responsabilités : [REPARTITION_EQUIPE.md](REPARTITION_EQUIPE.md).
Scénario de démo minute par minute : [DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md).

---

## 7. Structure du support (15 diapositives, très peu de texte)

Direction artistique : reprendre l'identité de l'app, « Lumière de fin d'après-midi ».

- Fond chaulé `#F1ECE6`, texte encre `#2A2521`, indigo `#2D3566` pour l'action, ocre `#D49A3A` pour « maintenant »,
  olive `#6F7A52` pour le sommeil (`mobile/src/theme/tokens.ts`).
- Typographies de l'app : **Bricolage Grotesque** (titres, chiffres) et **Atkinson Hyperlegible** (texte).
- Pas d'ombres, des filets fins, beaucoup d'air. Jamais de rouge/vert pour des états d'humeur.
- Captures **réelles** : `docs/screenshots/*.png` (mobile) et `docs/screenshots/web/*.png` (ordinateur).
- Transitions : fondu simple uniquement.
- Règle : **une idée par diapositive, au maximum 12 mots affichés** hors chiffres.

| # | Titre | Objectif | Contenu affiché | Visuel | Qui | Durée |
|---|---|---|---|---|---|---|
| 1 | MoodBalance | Première impression | Logo/nom + « Se comprendre avant la crise » + noms de l'équipe | Capture `home.png` sur un téléphone, fond chaulé | Amir | 0:20 |
| 2 | « Comment s'est passée ta semaine ? » | Faire ressentir le problème | Une seule question en grand | Aucun, ou une courbe vierge | Amir | 0:30 |
| 3 | Un spectre, des rythmes | Expliquer le spectre bipolaire et la cyclothymie | 3 colonnes : Bipolaire I · Bipolaire II · Cyclothymie (5 mots chacune) | Schéma de 3 courbes d'amplitudes différentes (illustratif, marqué « schéma ») | Amir | 0:45 |
| 4 | Le vrai problème | Le besoin | « Les variations s'oublient. Les rendez-vous se basent sur des souvenirs. » | Icônes sobres | Amir | 0:35 |
| 5 | Notre réponse | Solution + mission | 3 mots : Observer · Comprendre · Partager + phrase de mission | Trio de captures check-in / analyse / PDF | Amir | 0:50 |
| 6 | (Démo live) | — | Écran de l'app projeté | App | Ghofran | 3:00 |
| 7 | Ce que montrent tes données | Valeur ajoutée des analyses | « 7 jours minimum · toi vs toi · corrélation ≠ cause » | Capture `analytics.png` (secours) | Amine | intégré démo |
| 8 | Architecture | Montrer la maîtrise | Schéma 3 blocs : App Expo → API FastAPI → Base de données | Diagramme simple | Yassine | 0:45 |
| 9 | Sécurité & confidentialité | Rassurer | 4 pictos : Argon2id · Jetons 15 min · Chiffrement journal · Isolation des comptes | Pictogrammes | Yassine | 0:50 |
| 10 | Testé, pas seulement codé | Preuves | **82** tests backend · **61** tests mobiles · 0 erreur TypeScript | 3 grands chiffres | Yassine | 0:40 |
| 11 | Notre méthode : équipe + IA | Transparence | « Nous décidons, l'IA accélère, les tests vérifient » | Schéma en boucle | Yassine | 0:45 |
| 12 | Ce que MoodBalance ne fera jamais | Éthique | Pas de diagnostic · pas de prédiction · pas de numéro inventé | Liste de 3 | Imene | 0:40 |
| 13 | En cas de danger | Sécurité humaine | « SAMU 190 en premier, même hors ligne » | Capture `emergency.png` | Imene | 0:30 |
| 14 | Où nous en sommes, où nous allons | Limites + feuille de route | 2 colonnes : Fait / Prochaines étapes (validation clinique, tests Android, PostgreSQL, juridique, **« Mon assistant »**) | Frise | Imene | 0:50 |
| 15 | Se comprendre avant la crise | Conclusion | Phrase finale + « Merci » | Capture accueil | Imene | 0:30 |

> La diapositive 7 ne sert que de **secours** si la démo tombe : en temps normal Amine parle sur l'app en direct.

---

## 8. Règles d'or de la soutenance

1. **Montrer avant d'affirmer.** Chaque fonctionnalité citée est montrée ou prouvée par un chiffre vérifiable.
2. **Les mots interdits** : « diagnostiquer », « détecter une crise », « prédire », « validé médicalement »,
   « prêt à commercialiser », « 100 % sécurisé », « l'IA a analysé l'humeur », « notre IA détecte les crises », « l'assistant est un psychologue
virtuel ».
3. **Les mots à utiliser** : « observer », « décrire », « comparer à ses habitudes », « préparer le rendez-vous »,
   « MVP fonctionnel », « en attente de validation clinique ».
4. **Données de démo** : toujours dire « compte de démonstration fictif, données générées ». Les courbes de démo
   sont produites par une formule (sinus + aléatoire) dans `backend/app/seed.py` — ce ne sont **pas** des données
   de patients.
5. **L'IA** : en parler nous-mêmes, avant que le jury ne pose la question (diapositive 11).
6. **Les limites** : les annoncer nous-mêmes (diapositive 14). Un jury fait davantage confiance à une équipe qui
   connaît ses faiblesses.
7. **Chiffres de santé publique** : n'afficher que ceux que vous avez relus dans la source (voir
   [QUESTIONS_JURY.md](QUESTIONS_JURY.md), section A).

---

## 9. Petites incohérences de documentation à corriger avant le jour J

Le jury peut ouvrir le dépôt. Ces écarts n'affectent pas l'app mais peuvent être relevés :

| Fichier | Écart constaté | Réalité vérifiée |
|---|---|---|
| `README.md` (section Tests) | « 59 tests » backend, « 34 tests » mobiles | 82 et 61 |
| `docs/ARCHITECTURE.md` | « 19 tables », onglet « Plus », palette « Nocturne », typo « Fraunces + Manrope » | 25 tables ; onglets Aujourd'hui · Journal · Parler · Analyse · Soutien (Historique accessible depuis l'accueil) ; palette « Lumière de fin d'après-midi » ; Bricolage Grotesque + Atkinson Hyperlegible |
| `docs/CONTENT_REVIEW.md` | « `crisis_resources.json` ne contient aucun numéro par défaut » | Il contient maintenant la Tunisie et la France, sourcées |
| `README.md` (tableau) | « CI : tests backend (SQLite + PostgreSQL) » | La CI est écrite mais n'a jamais tourné (aucun dépôt distant) |
| `mobile/assets/` | Icône et écran de démarrage par défaut du template Expo | À remplacer avant toute capture d'écran d'appareil réel |
