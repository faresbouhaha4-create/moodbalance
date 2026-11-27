# Validation des contenus de santé

Les 7 articles livrés (`backend/app/content/library.py`) sont des **brouillons** rédigés pour le MVP.
Ils sont publiés avec le statut `pending_review` en développement et l'application affiche
« En attente de validation clinique ». En staging/production ils ne sont **pas** publiés automatiquement,
et l'API refuse en production la publication d'un contenu non approuvé.

## Processus

1. Un·e professionnel·le qualifié·e (psychiatre, psychologue clinicien·ne) relit chaque article :
   exactitude, ton non stigmatisant, absence de conseil thérapeutique individualisé.
2. Vérification de chaque source (URL active, organisme fiable : OMS, NHS, NIMH, HAS, sociétés savantes…).
3. Passage au statut `approved` via `PATCH /api/v1/admin/resources/{id}` avec `reviewed_by` renseigné
   (la date `reviewed_at` est enregistrée automatiquement), puis `is_published: true`.
4. Revue périodique : tous les 12 mois, ou dès qu'une source évolue.

## Ressources de crise

`backend/app/content/crisis_resources.json` ne contient **aucun numéro par défaut**. Pour chaque pays visé :
ajouter uniquement des contacts vérifiés sur une source officielle, avec `verified_at`, `verified_by`
et `source_url`, et les revoir tous les 6 mois.

## Exercices

Les exercices (respiration, ancrage, scan corporel, relaxation musculaire progressive…) sont des
pratiques de bien-être générales. Leur formulation doit aussi être relue, en particulier pour les
personnes pour qui certains exercices (rétention du souffle, attention au corps) peuvent être inconfortables.

## Repositionnement sur le spectre bipolaire

L'article d'introduction (slug historique `comprendre-la-cyclothymie`, conservé pour les favoris existants) a été
réécrit sous le titre « Comprendre les troubles bipolaires » (types I et II, cyclothymie), sources NIMH et NHS.
`python -m app.seed content` met à jour les brouillons non validés ; un article `approved` n'est jamais modifié par le code.
