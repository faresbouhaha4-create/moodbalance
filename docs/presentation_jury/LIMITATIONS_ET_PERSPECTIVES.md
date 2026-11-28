# Limitations et perspectives — l'état réel de MoodBalance

> Vérifié dans le code, les tests et la machine de développement le 28/11/2026 (0 h 31).
> Règle de présentation : **une limite annoncée par l'équipe est une preuve de maturité ; une limite découverte par le
> jury est une perte de confiance.**

---

## 1. État réel du produit en une phrase

> **MoodBalance est un MVP fonctionnel, testé automatiquement et vérifié en version web ; il n'est pas encore validé
> cliniquement, ni testé sur téléphone réel, ni déployé.**

| Niveau | Statut |
|---|---|
| Prototype / maquette | Dépassé : backend, base de données et app connectés |
| **MVP fonctionnel** | ✅ **Nous sommes ici** |
| Bêta privée (quelques utilisateurs encadrés) | Après les priorités 1 à 4 ci-dessous |
| Produit public | Après pilote, cadre juridique et validation clinique |

---

## 2. Vérification des limitations annoncées par l'équipe

| Limitation supposée | Toujours vraie ? | Constat précis |
|---|---|---|
| Tests exécutés sur SQLite | ✅ Oui | `conftest.py` utilise SQLite par défaut ; PostgreSQL seulement si `TEST_DATABASE_URL` est défini |
| PostgreSQL à valider | ✅ Oui | Ni PostgreSQL ni Docker installés sur la machine ; la CI qui le testerait n'a jamais tourné (aucun dépôt distant) |
| Tests Android / iOS réels à faire | ✅ Oui | App exercée uniquement en aperçu web ; Keychain/Keystore, notifications, partage PDF et composeur jamais essayés sur appareil |
| Articles en attente de validation clinique | ✅ Oui | 7 articles au statut `pending_review` ; aucun relecteur |
| Contenus d'urgence par pays à vérifier | ✅ Oui, en partie | Tunisie (190/198/197) et France sourcées le 27/11/2026 ; **Tunisie via sites d'ambassades**, à confirmer auprès du ministère de la Santé et de la Protection civile ; aucune ligne tunisienne de prévention du suicide vérifiée ; aucun autre pays |
| Fonctions de production à configurer | ✅ Oui | Clés secrètes, SMTP, PostgreSQL géré, sauvegardes hors site, Redis multi-instances, Sentry, fournisseur SMS (Twilio) pour les alertes SOS, comptes stores, icônes (encore celles du modèle Expo) |
| Conformité juridique à examiner | ✅ Oui | Loi organique tunisienne 2004-63 / INPDP, RGPD (AIPD, DPO), CGU et politique de confidentialité à rédiger par un juriste |

### Limitations supplémentaires découvertes pendant l'audit

| Limitation | Impact | Comment l'expliquer |
|---|---|---|
| **« Mon assistant » en mode démo uniquement** : réponses scriptées ; mode Claude jamais exécuté (SDK non installé, pas de clé) ; texte de crise et consignes non relus par un clinicien ; non commité | Ne jamais le présenter comme une IA | « La sécurité et le consentement ont été construits avant l'IA » |
| Les tests backend partagent un seul fichier SQLite (`test_moodbalance.db`) : deux exécutions simultanées se perturbent | Faux échecs possibles | Utiliser un `TEST_DATABASE_URL` propre à chaque exécution |
| Tensions entre l'assistant et `docs/ETHICS.md` (détection de crise, envoi du journal à un tiers, relecture clinique exigée) | Question éthique probable du jury | Voir [STRATEGIE_PRESENTATION.md](STRATEGIE_PRESENTATION.md#tensions-éthiques-à-résoudre-le-jury-exigeant-les-verra) |
| Code produit très rapidement (≈ 4 h de sessions Claude Code) et en grande partie testé par des tests eux-mêmes générés | Risque de défauts non détectés | « Revue de code et audit de sécurité indépendants prévus » |
| Aucune étude utilisateurs, aucun échange formel avec des soignants | Le besoin n'est pas validé sur le terrain | Première priorité : validation clinique et pilote |
| Chiffrement côté serveur, pas de bout en bout ; échelles d'humeur et de sommeil non chiffrées | Une fuite **base + clé** expose tout | Assumer, expliquer le compromis (recherche, PDF, analyses côté serveur) |
| Pas de saisie hors ligne (sauf l'écran d'urgence) | Check-in impossible sans réseau | Amélioration identifiée |
| Aucun test de charge | Capacité inconnue | Architecture prête à l'échelle horizontale, à mesurer |
| Aucun audit d'accessibilité | Conformité WCAG non démontrée | « Conçu selon WCAG 2.2 AA, audit à réaliser » |
| Interface en français uniquement ; pas de mode sombre ; pas d'import Health Connect / Apple Santé | Public limité | Feuille de route |
| Branche `feat/sos-samu-and-app-preview` non fusionnée dans `main`, rien de publié sur GitHub | Le jury ne peut pas consulter le dépôt | Fusionner et publier avant le jour J si vous voulez le montrer |
| Documentation partiellement obsolète (nombre de tests et de tables, navigation, palette, `CONTENT_REVIEW.md`) | Incohérences visibles | Liste en [STRATEGIE_PRESENTATION.md](STRATEGIE_PRESENTATION.md#9-petites-incohérences-de-documentation-à-corriger-avant-le-jour-j) |

---

## 3. Comment présenter les limites sans dévaloriser le projet

**La structure en 3 temps :** *ce qui est fait → ce qui reste → pourquoi c'est dans le bon ordre.*

> « Techniquement, MoodBalance fonctionne et ses garde-fous sont testés. Ce qui reste n'est pas du code à écrire, c'est
> de la validation : par des soignants, sur de vrais téléphones, sur l'infrastructure de production et sur le plan
> juridique. Pour une application de santé mentale, c'est exactement dans cet ordre qu'il faut avancer. »

| Au lieu de… | Dire… |
|---|---|
| « On n'a pas eu le temps de tester sur téléphone » | « Le test sur appareils réels est notre prochaine étape ; nous préférons vous montrer ce qui est vérifié. » |
| « Les articles ne sont pas validés » | « Les articles sont sourcés et affichés honnêtement comme en attente de validation clinique ; l'API bloque leur publication en production tant qu'ils ne sont pas approuvés. » |
| « PostgreSQL ne marche pas » | « Le code est compatible PostgreSQL et la CI est écrite pour le vérifier ; nous ne l'avons pas encore exécutée. » |
| « L'assistant n'est pas fini » | « Nous l'avons commencé par la sécurité et le consentement ; l'IA viendra après la relecture clinique. » |
| « Ce n'est pas légal pour l'instant » | « Le cadre juridique est identifié — INPDP, RGPD — et doit être validé par un juriste avant tout lancement. » |

---

## 4. Améliorations prioritaires (feuille de route)

### Avant le concours (immédiat, sans changer la démo)
1. Commiter le travail de l'assistant et relancer **tous** les tests la veille (82 + 61 au 28/11).
2. Fusionner la branche dans `main` ; publier sur GitHub si souhaité et vérifier que la CI passe réellement.
3. Corriger les incohérences de documentation.
4. Recréer la base de démo la veille.

### Priorité 1 — Sécurité clinique (mois 1)
- Relecture des 7 articles, des 8 pratiques, du texte de crise de l'assistant et de ses consignes par un psychiatre ou
  un psychologue clinicien.
- Validation des seuils (7 jours, 7 j vs 28 j) et des formulations.
- Confirmation des numéros tunisiens auprès des autorités ; recherche d'une ligne d'écoute tunisienne officielle.

### Priorité 2 — Appareils réels (mois 1)
- *Development build* Android puis iOS ; tests du composeur SAMU (sans appeler), des notifications, du stockage
  sécurisé, du partage du PDF, sur un téléphone d'entrée de gamme et un petit écran.

### Priorité 3 — Infrastructure (mois 2)
- PostgreSQL et Docker exécutés ; CI réellement active ; sauvegarde **et restauration** testées ; test de charge simple ;
  revue de code et audit de sécurité indépendants.

### Priorité 4 — Cadre juridique (mois 2, en parallèle)
- Avis juridique : INPDP (autorisation, transferts), AIPD, CGU, politique de confidentialité, procédure en cas de
  violation de données, choix d'un hébergeur adapté aux données de santé.

### Priorité 5 — « Mon assistant » (mois 2–3)
- Tests de sécurité sur un corpus de messages de détresse relu par des cliniciens (y compris en darija et en arabe),
  évaluation du mode IA, décision sur le fournisseur et l'hébergement, mise à jour de `ETHICS.md`.

### Priorité 6 — Pilote (mois 3)
- Petite étude avec des patients volontaires et leurs soignants, cadre éthique validé.
- Indicateurs : usage régulier sans pression, compréhension de ses données, utilité du PDF perçue par le soignant,
  absence d'effet négatif (anxiété liée au suivi).

### Ensuite
- Saisie hors ligne, mode sombre, Health Connect / Apple Santé, arabe et autres langues, autres pays (numéros
  uniquement depuis des sources officielles).

---

## 5. Ce qu'il ne faut jamais promettre

- Une date de lancement.
- Un nombre d'utilisateurs, un marché chiffré, un coût d'hébergement ou un prix non vérifiés.
- Une validation médicale, un partenariat ou un résultat d'étude qui n'existent pas.
- Que l'app « détecte », « prévient » ou « prédit » quoi que ce soit.
- Que l'assistant « est une IA » tant qu'il fonctionne en mode démo.
