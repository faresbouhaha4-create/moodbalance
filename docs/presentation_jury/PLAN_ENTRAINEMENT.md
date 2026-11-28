# Plan d'entraînement — 6 séances jusqu'au jour J

Principe : **comprendre d'abord, répéter ensuite, simuler enfin.** Chaque séance a un objectif mesurable.
Durée totale : environ 11 heures collectives + 3 à 4 heures de travail individuel par membre.

| Séance | Durée | Thème | Format | Livrable de sortie |
|---|---|---|---|---|
| 1 | 2 h | Appropriation du produit | Collectif, ordinateur ouvert | Chacun a utilisé l'app et relancé les tests |
| 2 | 1 h 30 | Scripts individuels | Individuel puis binômes | Chaque partie chronométrée ≤ sa durée |
| 3 | 2 h | Démo + transitions | Collectif | Démo réussie 3 fois de suite sans incident |
| 4 | 2 h | Questions-réponses croisées | Collectif | Chacun répond aux 12 questions universelles |
| 5 | 2 h | Simulation jury difficile | Collectif + 2 invités | Grille d'évaluation remplie |
| 6 | 1 h 30 | Répétition générale (J-1) | Conditions réelles | Passage complet ≤ 14:30 + checklist démo cochée |

---

## Séance 1 — S'approprier MoodBalance (2 h)

Objectif : que **chaque membre ait lui-même touché le produit et le code**. Indispensable vu la part de l'IA dans le
développement : le jury testera votre compréhension.

1. **(20 min)** Chacun lance l'API et l'app (commandes du [README](../../README.md)), se connecte au compte démo,
   fait un check-in, une nuit, une entrée de journal, génère un PDF.
2. **(15 min)** Chacun lance les tests et note le résultat réel :
   ```powershell
   cd backend; .venv\Scripts\pytest -q
   ```
   ```powershell
   cd mobile; npx jest
   ```
3. **(45 min)** Visite guidée du code par Yassine (projeté) : `api/routes/tracking.py` → `services/tracking_service.py`
   → `repositories/base.py` (`OwnedRepository`) → `db/base.py` (`EncryptedText`) → `services/analytics_service.py`
   (seuils) → `services/assistant/service.py` (ordre sécurité → modèle) → `mobile/src/app/mood/new.tsx`.
4. **(20 min)** Exercice « une modification » : chaque membre, à tour de rôle, change une valeur simple (ex.
   `MIN_DAYS_FOR_TRENDS = 7` → `5`), relance les tests concernés, observe, puis **annule** (`git checkout -- <fichier>`).
5. **(20 min)** Chaque membre remplit sa ligne de la section 5 de
   [CONTRIBUTIONS_DEVELOPPEMENT.md](CONTRIBUTIONS_DEVELOPPEMENT.md) avec ce qu'il a **réellement** fait.

✅ Sortie : 5 membres capables de dire « j'ai lancé l'app et les tests moi-même ».

## Séance 2 — Scripts individuels (1 h 30)

1. **(30 min, seul)** Réécrire son script avec ses propres mots à partir de [REPARTITION_EQUIPE.md](REPARTITION_EQUIPE.md).
   Garder les phrases en gras.
2. **(30 min, seul)** Le dire **5 fois à voix haute**, chronomètre en main. Noter les temps. S'enregistrer une fois
   au téléphone et se réécouter.
3. **(30 min, binômes)** Amir ↔ Imene, Ghofran ↔ Amine, Yassine ↔ Amine (rotation). Le binôme note : débit, mots
   parasites (« euh », « du coup », « en fait »), regard, jargon non expliqué.

Repères de temps : Amir 2:50–3:00 · Ghofran et Amine : calés sur la démo · Yassine 2:50–3:00 · Imene 2:20–2:40.
Débit cible : 130 mots/min. Au-dessus de 150, le jury décroche.

## Séance 3 — Démo et transitions (2 h)

1. **(15 min)** Préparation technique complète, comme le jour J ([DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md), section 2).
2. **(45 min)** Démo Ghofran + Amine (6 min) répétée **5 fois**. Chronométrer chaque bloc. Ajuster.
3. **(20 min)** Exercices d'incident : un membre provoque un incident sans prévenir (couper l'API, recharger la page).
   Ghofran et Imene appliquent le plan de secours. Objectif : bascule en ≤ 10 s, phrase calme.
4. **(25 min)** Les 5 transitions, enchaînées à la suite : la dernière phrase de chacun + la première du suivant,
   10 fois de suite, jusqu'à ce que ce soit fluide. Travailler aussi **les déplacements** (qui se lève, où se place-t-on).
5. **(15 min)** Enregistrer la **vidéo de secours** de la démo (5 min, écran seul).

✅ Sortie : 3 démos d'affilée sans accroc, vidéo de secours enregistrée.

## Séance 4 — Questions croisées (2 h)

But : **n'importe quel membre peut répondre aux questions essentielles**, même hors de sa partie.

1. **(40 min) « Roulette »** : on imprime les 72 questions de [QUESTIONS_JURY.md](QUESTIONS_JURY.md) sur des cartes.
   Un membre tire une carte et l'attribue à **quelqu'un d'autre que le responsable**. Réponse ≤ 40 s. Les autres notent :
   - réponse donnée dans la première phrase (0/1)
   - une preuve concrète (chiffre, fichier, écran) (0/1)
   - honnêteté sur les limites, aucun chiffre inventé (0/1)
2. **(30 min)** Les **12 questions universelles** (A4, A6, B6, C2, C3, D8, D9, E1, G3, G4, P3, P9) : chaque membre les
   traite toutes. Objectif : 3/3 sur chacune.
3. **(20 min)** Répétition des réponses sensibles avec leur responsable : E1, E3, E10 (IA et rapidité du
   développement), G3/G4 (assistant), P3 (crise suicidaire).
4. **(15 min)** Exercice « je ne sais pas » : réponses à des questions impossibles ; chacun s'entraîne à dire
   « Nous ne l'avons pas vérifié, c'est une prochaine étape » sans se déstabiliser.
5. **(15 min)** Lecture par chaque remplaçant du script de son binôme ([FICHES_EQUIPE.md](FICHES_EQUIPE.md), binômes de secours).

## Séance 5 — Simulation d'un jury difficile (2 h)

Inviter 2 personnes extérieures si possible (un profil technique, un profil santé ou non technique).
Leur donner la liste des questions pièges et leur demander d'être **exigeants**.

1. **(20 min)** Passage complet de 15 min, chronométré, sans interruption.
2. **(30 min)** Questions du « jury » : enchaîner sans pause, couper la parole, demander « prouvez-le », poser une
   question sur la partie d'un autre membre, insister sur l'IA (« donc vous n'avez rien codé ? »), sur l'assistant
   (« votre IA parle à des personnes suicidaires ? »), et sur la cyclothymie vs bipolaire.
3. **(30 min)** Débriefing avec la grille :

| Critère | Note /5 | Commentaire |
|---|---|---|
| Accroche et première minute | | |
| Clarté du problème humain | | |
| La démo prouve que le produit est réel | | |
| Compréhension technique visible | | |
| Honnêteté sur l'IA et les limites | | |
| Gestion du temps (≤ 14:30) | | |
| Transitions | | |
| Réponses aux questions (précision, calme) | | |
| Cohérence d'équipe (pas de contradiction entre membres) | | |

4. **(40 min)** Corriger les 3 points les plus faibles, puis rejouer uniquement ces passages.

## Séance 6 — Répétition générale J-1 (1 h 30)

1. **La veille au soir** : recréer `demo.db` ([DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md)), relancer **tous les
   tests**, mettre à jour les chiffres dans les scripts **si le résultat a changé** (notamment avec l'assistant).
2. **(20 min)** Passage complet en conditions réelles : debout, vêtements du jour J, projecteur ou grand écran,
   ordinateur du jour J.
3. **(20 min)** Questions rapides (10 questions tirées au hasard).
4. **(20 min)** Deuxième passage complet. Objectif : **≤ 14:30**.
5. **(10 min)** Checklist démo + matériel. Répartition des appareils et de la clé USB.
6. Arrêter là. Pas de nouvelle modification du produit ni des scripts après cette séance.

---

## Chronométrage de référence

| Repère | Temps écoulé visé | Si en retard de > 20 s |
|---|---|---|
| Fin d'Amir | 3:00 | Ghofran saute le check-in détaillé (garde le check-in express + journal) |
| Fin de Ghofran | 6:00 | Amine saute la pratique guidée (cite les pratiques à l'oral) |
| Fin d'Amine | 9:00 | Yassine raccourcit la diapo Architecture à 2 phrases |
| Fin de Yassine | 12:00 | Imene supprime la phrase sur l'assistant et garde limites + conclusion |
| Fin d'Imene | ≤ 14:30 | — |

Signaux du gardien du temps (Yassine, puis Amir pendant le passage de Yassine) : 1 doigt = 1 minute restante,
poing fermé = conclure maintenant.

---

## Le matin du jour J

- [ ] Pas de nouvelle répétition complète : seulement les premières phrases de chacun et les transitions
- [ ] Arrivée 45 minutes avant, test du projecteur et de la lisibilité depuis le fond
- [ ] Préparation démo selon la checklist ([DEMONSTRATION_PRODUIT.md](DEMONSTRATION_PRODUIT.md), section 6)
- [ ] Eau, téléphones en silencieux (sauf l'appareil de secours, en mode avion)
- [ ] Rappel collectif des 3 messages : **vrai problème humain · produit réel et testé · équipe lucide**
