# Principes éthiques et sécurité psychologique

Ces règles s'appliquent à toute nouvelle fonctionnalité, en particulier « intelligente ».

## Ce que MoodBalance ne fait jamais

- Aucun diagnostic, aucune étiquette clinique attribuée à l'utilisateur.
- Aucune prédiction d'épisode, aucune « alerte » présentée comme certaine.
- Aucune recommandation de modification de traitement ou de médicament.
- Aucune simulation de psychologue, psychiatre ou thérapeute.
- Aucun classement, score ou comparaison de l'utilisateur à d'autres personnes.
- Aucun numéro d'urgence ou service local inventé (voir `crisis_resources.json`).
- Aucune détection automatique de crise : l'app n'est pas surveillée et le dit clairement.

## Règles de formulation des observations

1. Décrire, ne pas interpréter : « les jours où tu as enregistré moins de sommeil ont **aussi** montré… ».
2. Toujours rappeler qu'une co-occurrence n'est pas une cause.
3. Afficher sur quoi l'observation repose (nombre de jours, moyennes, corrélation).
4. Ne rien conclure en dessous des seuils (`MIN_DAYS_FOR_TRENDS = 7`, `MIN_PAIRS_FOR_COMPARISON = 7`,
   `MIN_FACTOR_OCCURRENCES = 4`) — afficher à la place un message de patience.
5. Vocabulaire neutre : pas de « bon/mauvais » jour ; échelle personnalisable par l'utilisateur.
   Un test automatisé vérifie l'absence de termes cliniques dans les observations générées.

## Expérience sans pression

- Rappels facultatifs, ton doux (« si tu veux », « quand tu veux »), pause en un geste, désactivation globale.
- Pas de séries (« streaks »), pas de badges de régularité, pas de reproches en cas d'oubli.
- Indicateurs masquables (énergie, stress, irritabilité, sommeil, humeur dans les graphiques).
- Animations douces, désactivables, et respect du réglage système « réduire les animations ».
- Exercices présentés comme des pratiques de bien-être facultatives, interrompables à tout moment.

## Fonctionnalités futures « IA »

Toute fonctionnalité future (résumé hebdomadaire, suggestions de routines, organisation du journal,
recommandations de contenus) doit :
- produire des `Insight` au même format, avec `basis` et `caution` ;
- fonctionner sans envoyer le contenu du journal à un tiers, sauf consentement explicite dédié et cadre légal adapté ;
- être relue par un·e professionnel·le de santé mentale avant mise en production.

## Comparaison avec ses propres habitudes

- Toujours la personne avec elle-même : 7 derniers jours comparés aux 28 précédents, jamais à une norme.
- Minimums : 4 jours récents et 10 jours de référence par indicateur, sinon rien n'est affiché.
- Vocabulaire descriptif uniquement (« plus court que d'habitude ») ; jamais « épisode », « manie », « rechute »
  (un test automatisé le vérifie). Chaque comparaison rappelle qu'un écart n'a pas de signification médicale en soi.
- Le plan de soutien est écrit par la personne, idéalement avec son soignant ; il n'est jamais analysé.

## Jours difficiles et jours d'énergie haute

- Check-in express par défaut (deux gestes), détails seulement sur demande.
- Aucune série, aucun score de régularité, aucune récompense : rien qui pousse à « performer ».
- Palette sans rouge ni vert pour les états : échelle de l'ombre (bas) à la lumière (haut), toujours doublée de
  chiffres et de mots.
- Animations rares, lentes, désactivées si le système ou la personne le demande.
