# « Mon assistant » — soutien émotionnel conversationnel

Un espace où la personne peut parler librement de ce qu'elle traverse (émotions, sommeil, relations,
travail, quotidien), être écoutée sans jugement, mettre des mots sur ce qu'elle ressent, prendre du recul
et trouver des pistes simples : un exercice apaisant, une question pour mieux comprendre, le conseil
d'en parler à un soignant quand c'est justifié.

> **État actuel : mode démonstration.** Aucune clé d'IA n'est configurée. Les réponses sont produites
> par un script (`DemoProvider`) et l'application l'écrit partout : bandeau sur l'accueil, mention
> « Réponse simulée · mode démo » sous chaque réponse, rappel sous la zone de saisie. Elles ne sont
> jamais présentées comme venant d'une IA.

## Où se trouve la fonctionnalité

- **Onglet central « Parler »** (`mobile/src/app/(tabs)/assistant.tsx`) : rôle expliqué en 4 points,
  « Nouvelle conversation », 5 suggestions pour commencer, historique avec suppression.
- **Conversation** (`mobile/src/app/assistant/[id].tsx`) : bulles, indicateur de réponse en cours,
  zone de saisie (Entrée envoie sur le web), exercices suggérés cliquables, carte d'aide en cas de crise.
- **Ce que l'assistant peut voir** (`mobile/src/app/assistant/settings.tsx`) : consentement par catégorie.
- Accès aussi depuis l'onglet Soutien. L'Historique quitte la barre d'onglets mais reste ouvert depuis
  « Cette semaine » sur l'accueil (avec un bouton retour).

## Architecture

```
Mobile (Expo)                     Backend (FastAPI)
assistantApi ──► /assistant/* ──► routes/assistant.py
                                    └─ services/assistant/service.py
                                         1. enregistre le message (chiffré)
                                         2. safety.assess()  ──crise──► texte fixe + numéros vérifiés du pays
                                         3. context.build_context()  (catégories consenties seulement)
                                         4. providers.active_provider().reply(SYSTEM_PROMPT, contexte, historique)
                                              ├─ DemoProvider      (actuel, scripté, étiqueté « demo »)
                                              └─ AnthropicProvider (Claude, prêt à brancher)
```

| Élément | Fichier |
|---|---|
| Modèles (paramètres, conversations, messages chiffrés) | `backend/app/models/assistant.py`, migration `8ef49a8efc8f` |
| Instructions système (comportement attendu) | `backend/app/services/assistant/prompts.py` |
| Détection de crise et texte de sécurité | `backend/app/services/assistant/safety.py` |
| Contexte MoodBalance consenti | `backend/app/services/assistant/context.py` |
| Couche fournisseur (interface, démo, Claude) | `backend/app/services/assistant/providers.py` |
| Routes | `backend/app/api/routes/assistant.py` |

### API

`GET /assistant/status` (mode démo ou IA, avertissement) · `GET/PUT /assistant/settings` (catégories
consenties) · `GET/POST /assistant/conversations` · `GET/PATCH/DELETE /assistant/conversations/{id}` ·
`POST /assistant/conversations/{id}/messages` → `{user_message, reply, safety: {level, resources}}`.

### Données

- `assistant_conversations.title` et `assistant_messages.content` sont **chiffrés au repos** (Fernet, même
  clé et même rotation que le journal).
- Chaque réponse garde `provider` (`demo`, `safety`, `anthropic`), `model`, `context_used` (catégories
  réellement partagées) et `suggestions` (exercices proposés).
- Suppression d'une conversation = **effacement définitif** des messages. Suppression du compte = tout
  disparaît (cascade). Les conversations figurent dans **l'export RGPD** (`GET /me/export`).
- Isolation : toute conversation d'un autre compte répond 404.
- Limite : 60 messages par heure et par personne (`ASSISTANT_MAX_MESSAGES_PER_HOUR`).

## Confidentialité : le contexte MoodBalance

Par défaut l'assistant ne connaît **que la conversation**. La personne peut autoriser, une par une :
check-ins, tendances, sommeil, journal (extraits des 3 dernières notes), exercices. Le résumé couvre
14 jours, il est envoyé dans un bloc `<contexte_moodbalance>` séparé des instructions, et retirer une
catégorie a un effet immédiat. Sous chaque réponse, l'app indique ce qui a été pris en compte.

## Sécurité

1. **Contrôle de crise déterministe avant tout modèle** (`safety.assess`) : idées suicidaires,
   automutilation, passage à l'acte, danger immédiat. En cas de crise, **aucun modèle n'est appelé** :
   la réponse est un texte fixe relu, et l'app affiche le **numéro vérifié du pays** (SAMU 190 en
   Tunisie), le bouton « Prévenir mes proches et mon médecin » et rappelle que personne n'a été prévenu.
   Pays non vérifié : aucun numéro inventé.
2. Niveau « préoccupation » (épuisement, désespoir) : la conversation continue, une carte discrète
   rappelle les ressources d'aide.
3. Instructions système : pas de diagnostic, aucun conseil sur un traitement, pas de minimisation ni
   d'optimisme forcé, ne jamais prétendre avoir contacté quelqu'un, ne jamais inventer de numéro.
4. Si le fournisseur échoue ou refuse, le message de la personne reste enregistré et l'erreur est dite
   clairement.

Le contrôle par mots-clés est volontairement prudent (une fausse alerte affiche de l'aide ; une alerte
manquée pourrait laisser quelqu'un seul). Il doit être relu et enrichi par l'équipe clinique.

## Brancher une vraie IA (le jour où une clé est disponible)

```powershell
backend\.venv\Scripts\pip install anthropic
```

Puis dans l'environnement du backend :

```
ASSISTANT_PROVIDER=anthropic
ANTHROPIC_API_KEY=...            # jamais dans le code ni dans Git
ASSISTANT_MODEL=claude-opus-5-5  # par défaut
```

Rien d'autre ne change : stockage, consentement, contrôle de crise et interface restent identiques ; l'app
passe automatiquement du bandeau « démo » à l'avertissement IA. L'adaptateur utilise le SDK officiel,
la réflexion adaptative, les instructions mises en cache et le **repli serveur en cas de refus**
(`fallbacks: "default"`, bêta `server-side-fallback-2026-07-01`). Pour un autre fournisseur, il suffit
d'écrire une classe avec la méthode `reply(system, context, history)`.

Avant une mise en production avec IA : relecture clinique du prompt (`PROMPT_VERSION`), jeu d'évaluation
sur des conversations types (dont des situations de crise), information claire des utilisateurs et mise
à jour de l'analyse d'impact (données de santé transmises à un sous-traitant).

## Tests

- Backend `tests/test_assistant.py` : mode démo déclaré, création/sauvegarde/suppression définitive,
  chiffrement au repos, isolation entre comptes, aucune donnée sans consentement (et révocation immédiate),
  règles du prompt, crise sans appel au modèle avec le 190, pays inconnu sans numéro, détection,
  préoccupation, panne du fournisseur, export, pas de répétitions en démo.
- Mobile `__tests__/assistant.test.tsx` : accueil (rôle, démo, suggestions), démarrage par suggestion,
  suppression, envoi et indicateur, étiquettes honnêtes, contexte affiché, crise (SAMU d'abord), panne,
  consentement désactivé par défaut.
