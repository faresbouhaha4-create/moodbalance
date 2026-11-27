# MoodBalance SOS : appeler les secours, prévenir ses proches et son médecin

Objectif : quand une personne est en danger immédiat, lui permettre de **joindre les secours médicaux le plus vite
possible**, puis de mobiliser ses proches et son médecin, selon ce qu'elle a autorisé.

## Principes non négociables

1. **Le SAMU est joint par un appel de l'utilisateur, jamais par MoodBalance.** Le bouton ouvre le composeur du
   téléphone avec le numéro prérempli ; c'est la personne qui appuie sur « Appeler ». Un SMS ou un email envoyé
   au 190 n'est **pas** une alerte officielle : MoodBalance n'en envoie jamais.
2. **Ne jamais prétendre que l'appel a eu lieu.** Après l'appui, l'app écrit « Ton téléphone affiche le 190.
   Appuie sur « Appeler » pour joindre les secours. », jamais « appel effectué ».
3. **Aucun numéro inventé.** Les numéros viennent uniquement de `backend/app/content/crisis_resources.json`, chacun
   avec `source_url` officielle et `verified_at`. Un pays absent n'affiche aucun numéro, seulement les consignes
   universelles et l'annuaire Find A Helpline.
4. **Le 190 n'est pas universel.** Le pays affiché vient, dans l'ordre : du choix fait sur l'écran d'urgence, du
   pays enregistré dans les préférences, puis de la région du téléphone. Il peut être changé à tout moment.
5. **Toujours une solution de repli.** Le numéro est écrit en grand (on peut le composer depuis un autre téléphone).
   Sans réseau, l'app utilise une copie embarquée du fichier (`mobile/src/content/emergency.json`, identique au
   fichier serveur, vérifié par un test). Si l'appareil ne peut pas appeler (tablette, simulateur, ordinateur),
   l'app le dit et propose de composer le numéro ailleurs ou de demander à quelqu'un d'appeler.
6. **Les proches et le médecin ne sont prévenus que s'ils ont accepté** (lien de consentement reçu sur le canal
   vérifié), et seulement quand l'utilisateur appuie lui-même sur le bouton. Rien n'est déclenché par les données.
7. **Statuts honnêtes.** « Envoyé » ≠ « reçu » ≠ « lu ». Un destinataire confirme la réception par un bouton
   (un simple aperçu de lien ne compte pas).

Toute transmission automatique d'une alerte au SAMU exigerait un **accord officiel** avec le service concerné et
une validation technique et juridique. Elle n'est pas implémentée.

## Parcours « danger immédiat » (`/sos`)

Une seule page, sans formulaire, dans cet ordre :

1. **Appeler le SAMU (190 en Tunisie)** — disponible immédiatement, même déconnecté, même sans réseau.
2. **Prévenir mes proches de confiance** — un appui envoie l'alerte aux contacts qui ont accepté ; le suivi
   par destinataire s'affiche ensuite. Rien n'est attendu avant de proposer l'appel au SAMU.
3. **Contacter mon médecin** — appel direct (composeur) et/ou message d'alerte s'il a accepté.
4. **Autres ressources** — Protection civile (198), Police secours (197), lignes d'écoute, annuaire.

L'écran d'urgence (`/crisis`) affiche le SAMU en premier, en grand, puis l'accès au parcours ci-dessus.

## Implémentation

| Élément | Fichier |
|---|---|
| Numéros vérifiés (source + date par numéro) | `backend/app/content/crisis_resources.json` |
| Contrôle du fichier (`validate()`), ligne médicale prioritaire | `backend/app/services/safety.py` |
| Contacts, consentement, alertes, accusés de réception | `backend/app/api/routes/sos.py`, `backend/app/services/sos_service.py` |
| Ouverture du composeur (Android, iOS, web, indisponible) | `mobile/src/utils/call.ts` |
| Bouton d'appel | `mobile/src/components/sos/EmergencyCallButton.tsx` |
| Écran d'urgence / parcours danger immédiat / contacts | `mobile/src/app/crisis.tsx`, `mobile/src/app/sos.tsx`, `mobile/src/app/settings/contacts.tsx` |

Détails par plateforme :

- **Android** : `tel:190` ouvre le composeur, numéro prérempli. `canOpenURL` n'est pas utilisé (masqué par la
  visibilité des paquets d'Android 11+) ; un échec d'ouverture est signalé comme « appareil sans téléphone ».
- **iOS** : `tel:` est déclaré dans `LSApplicationQueriesSchemes` (`app.json`) ; iOS demande confirmation avant
  d'appeler. Sur iPad/simulateur, `canOpenURL` est faux et l'alternative s'affiche.
- **Web** : lien `tel:190` suivi par le navigateur ; le numéro reste affiché en clair pour les ordinateurs.

## Tests

| Exigence | Test |
|---|---|
| Bouton SAMU sur Android | `mobile/__tests__/emergency.test.tsx` › dial › Android |
| Bouton SAMU sur iOS (+ confirmation système) | › dial › iOS |
| Lien téléphonique web | › dial › web ; vérifié aussi dans le navigateur (requête `tel:190`) |
| Affichage selon le pays (TN 190, FR 15, pays inconnu : rien) | › crisis screen ; `backend/tests/test_sos.py` |
| Appareil sans téléphone | › gives an alternative when the device cannot call |
| Solution de repli permanente (hors ligne) | › still shows the SAMU when the server is unreachable |
| Ordre du parcours danger immédiat, alerte en un appui | › immediate danger |
| Sources et dates obligatoires, copie embarquée identique | › crisis data ; `test_every_emergency_number_has_an_official_source_and_date` |
| Consentement avant toute alerte, statuts honnêtes, limite de débit | `backend/tests/test_sos.py` |

À faire sur appareils réels avant le lancement : appui sur le bouton sur un Android et un iPhone avec carte SIM
(vérifier que le composeur affiche bien 190 **sans lancer l'appel**), et sur un iPad (alternative affichée).

## Ajouter un pays

1. Trouver le numéro sur une **source officielle** (site gouvernemental, ministère, service d'urgence).
2. L'ajouter dans `crisis_resources.json` avec `source_url`, `verified_at`, `medical: true` pour la ligne
   médicale (une seule par pays).
3. Copier le fichier dans `mobile/src/content/emergency.json` (un test échoue s'ils diffèrent).
4. Revoir tous les 6 mois.
