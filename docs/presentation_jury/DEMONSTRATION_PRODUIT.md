# Démonstration produit — scénario chronométré (03:00 → 09:00)

> **Principe :** le jury doit **voir** une donnée entrer dans l'app et **se retrouver** ailleurs (accueil, historique,
> analyse, PDF). C'est la preuve la plus forte qu'il ne s'agit pas d'une maquette.

---

## 1. Quel support choisir (décision argumentée)

| Option | État vérifié | Recommandation |
|---|---|---|
| **A. Aperçu web Expo sur l'ordinateur, fenêtre au format téléphone (390 × 844), projeté** | ✅ Utilisé pendant le développement (captures `docs/screenshots/`), parcours connexion → check-in → base → accueil → analyse vérifié | **Option principale** |
| B. Vrai téléphone Android (Expo Go ou *development build*) | ❌ **Jamais testé** sur appareil physique (README, docs/SOS.md) | Seulement si l'équipe l'a fait tourner **sans erreur lors d'au moins 2 répétitions complètes** avant le jour J |
| C. Vidéo enregistrée de la démo (à produire par l'équipe) | À faire | **Secours n°1** |
| D. Captures réelles `docs/screenshots/*.png` | ✅ Existantes | **Secours n°2** |

Pourquoi le web en principal : c'est le seul mode **vérifié**. Un téléphone ajoute trois risques (réseau Wi-Fi de la
salle, IP du PC à joindre, comportements natifs non testés). Le consigne de l'équipe est respectée : *on ne prétend
pas que le téléphone fonctionne parfaitement*.

**Ce qu'il faut dire au jury (une phrase, par Ghofran) :**
> « Nous vous montrons l'application dans sa version web de développement, au format d'un téléphone : c'est
> exactement le même code que l'application Android et iOS. »

**Limites du mode web à connaître** (pour ne pas être surpris) :
- un **rechargement de page déconnecte** (les jetons sont gardés en mémoire sur le web) → ne jamais appuyer sur F5 ;
- les **notifications** sont désactivées sur le web → ne pas montrer les rappels comme « qui sonnent » ;
- le **PDF** est téléchargé/ouvert par le navigateur au lieu de la feuille de partage du téléphone → ⚠️ à tester en répétition ;
- le bouton « Appeler le SAMU » ouvre un lien `tel:` → **ne pas cliquer dessus** sur l'ordinateur pendant la démo.

### Option B — si vous voulez tenter le téléphone Android

Conditions minimales, toutes à cocher **avant** de décider :
- [ ] `EXPO_PUBLIC_API_URL=http://<IP-du-PC>:8001/api/v1`, PC et téléphone sur **le même réseau** (partage de connexion du téléphone recommandé, pas le Wi-Fi de la salle) ;
- [ ] parcours complet de la démo réussi 2 fois sur le téléphone ;
- [ ] recopie d'écran Android → projecteur testée (câble ou logiciel type scrcpy) ;
- [ ] le jury est prévenu : « première présentation sur téléphone réel ».

Gain si ça marche : montrer **le bouton SAMU qui ouvre le composeur avec le 190 prérempli** (sans appuyer sur
« Appeler »). À défaut, rester sur le web : la démo sera tout aussi convaincante.

---

## 2. Préparation technique (la veille et le matin)

### La veille : base de démo neuve et datée du jour

Les données de démo sont **relatives à la date du jour** (28 nuits et 2 check-ins par jour avant la date d'exécution).
Une base créée trop tôt donnera des graphiques vides pour les derniers jours. Recréez-la **la veille au soir** :

```powershell
cd backend
Remove-Item demo.db -ErrorAction SilentlyContinue
$env:DATABASE_URL = "sqlite:///./demo.db"; $env:ENVIRONMENT = "development"
.venv\Scripts\alembic upgrade head
.venv\Scripts\python -m app.seed content
.venv\Scripts\python -m app.seed demo
```

Compte de démonstration fictif : `demo@example.com` / `DemoPassword1` (prénom affiché « Alex »).
**Ne jamais** faire la démo avec un compte personnel (la base `dev.db` contient un compte réel d'un membre).

### Le matin / 30 minutes avant

1. Lancer l'API de démo (port 8001) et l'app web de démo (port 8082) — configurations `api-demo` et `mobile-web-demo`
   de `.claude/launch.json`, ou à la main :
   ```powershell
   cd backend; $env:DATABASE_URL="sqlite:///./demo.db"; $env:CORS_ORIGINS='["http://localhost:8082"]'; .venv\Scripts\uvicorn app.main:app --port 8001 --no-access-log
   ```
   ```powershell
   cd mobile; $env:EXPO_PUBLIC_API_URL="http://localhost:8001/api/v1"; npx expo start --web --port 8082
   ```
2. Ouvrir Chrome sur `http://localhost:8082`, outils de développement → mode appareil 390 × 844, zoom navigateur pour
   que l'écran soit lisible au fond de la salle. Fermer les outils de développement ensuite si possible.
3. **Se connecter** avec le compte démo, puis revenir sur l'onglet « Aujourd'hui ». Ne plus recharger la page.
4. Couper notifications Windows, mises à jour, veille de l'écran. Batterie branchée.
5. Ouvrir dans un autre onglet/appareil : la vidéo de secours et le dossier `docs/screenshots/`.
6. Faire **une répétition rapide** de 2 minutes (check-in + analyse) pour « réveiller » l'API. Le check-in ajouté le
   matin restera visible : c'est normal et cohérent (« Alex a déjà fait un check-in ce matin »).

> Tout fonctionne **sans Internet** (API et app en local sur le PC), sauf les liens externes des articles.

---

## 3. Le scénario

Personnage : **Alex**, compte fictif. Fil rouge : *un jour où l'énergie est basse*.
Pilote (manipule) : **Ghofran** du début à la fin. Narration : Ghofran (03:00–06:00) puis Amine (06:00–09:00).

### Bloc 1 — Ghofran Hsairi (03:00 → 06:00)

| Temps | Écran | Action à l'écran | Ce que Ghofran dit (base) | Ce que le jury doit comprendre |
|---|---|---|---|---|
| 03:00 – 03:15 | — | — | « Nous vous montrons l'app dans sa version web de développement, au format téléphone : c'est le même code que sur Android et iOS. Le compte est fictif : Alex, données générées. » | Honnêteté, même code mobile |
| 03:15 – 03:50 | **Aujourd'hui** (accueil) | Ne rien toucher, puis montrer du doigt l'arc, la semaine, la dernière nuit | « Voici l'accueil d'Alex. Cet arc, c'est sa journée : chaque point est un check-in, posé à l'heure où il a été fait. En dessous, la semaine en 7 carreaux, et la dernière nuit comparée à ses habitudes. Pas de score, pas de série à maintenir. » | Première impression visuelle ; design pensé, pas un template |
| 03:50 – 04:30 | **Check-in express** | Toucher « Comment te sens-tu maintenant ? » → régler **Humeur 4**, **Énergie 3** → Enregistrer | « Imaginez un jour où l'énergie est basse. Alex n'a pas envie de remplir un formulaire. Deux gestes : humeur, énergie. C'est enregistré. Moins de dix secondes. » | **Conçu pour les jours difficiles** |
| 04:30 – 04:45 | **Aujourd'hui** | Montrer le nouveau point sur l'arc | « Et voilà le nouveau point sur l'arc, à l'heure qu'il est. La donnée vient d'être enregistrée dans la base et renvoyée par le serveur. » | **Preuve que c'est réel** (moment clé, prendre son temps) |
| 04:45 – 05:25 | **Check-in détaillé** | Nouveau check-in → « Ajouter des détails » → montrer les dimensions (stress, anxiété, irritabilité, agitation, motivation, activité, impulsivité), une émotion, un facteur, taper une courte note → Enregistrer | « Les jours où on en a l'énergie, on peut aller plus loin. Ces dimensions comptent dans le spectre bipolaire : l'agitation, l'impulsivité, l'activité. Chacun choisit celles qu'il veut suivre. Et cette note est chiffrée : visible par Alex seul. » | **Multidimensionnel**, adapté au spectre bipolaire ; confidentialité |
| 05:25 – 05:50 | **Journal** (onglet) | Ouvrir l'onglet Journal → montrer la liste, la recherche, ouvrir une entrée | « Le journal, pour les pensées plus longues. Titre et contenu sont chiffrés dans la base de données. Même nous, avec la base sous les yeux, ne pouvons pas les lire sans la clé. » | Journal privé chiffré |
| 05:50 – 06:00 | Onglet **Analyse** (juste l'ouvrir) | — | « Un check-in seul, c'est un instant. Mais au bout de quelques semaines… Amine va vous montrer ce que ces données deviennent. » | Transition |

> Option si Ghofran a de l'avance (≥ 20 s) : **Historique** (depuis « Cette semaine » sur l'accueil — ce n'est plus un onglet) pour montrer les check-ins du jour avec le tampon
> « note ». Sinon, ne pas le montrer.

### Bloc 2 — Amine Ladjimi (06:00 → 09:00)

Ghofran manipule, Amine parle face au jury (en montrant l'écran).

| Temps | Écran | Action | Ce qu'Amine dit (base) | Ce que le jury doit comprendre |
|---|---|---|---|---|
| 06:00 – 06:50 | **Analyse → Par rapport à tes habitudes** | Montrer le bloc, puis toucher « sur quoi c'est basé ? » sur une observation | « Voici le cœur de MoodBalance. L'app compare les 7 derniers jours d'Alex à ses 28 jours précédents. **Alex comparé à Alex, jamais à une moyenne.** Et chaque observation dit sur quoi elle repose : nombre de jours, moyennes. Elle rappelle aussi qu'un écart n'a pas de signification médicale en soi. » | Comparaison à soi, transparence |
| 06:50 – 07:25 | **Analyse → Évolution** | Montrer les courbes, changer une dimension (ex. ajouter Sommeil), changer la période 30 j | « Les courbes : humeur, énergie, sommeil, au choix, trois au maximum pour rester lisibles. Quand un jour manque, la courbe s'interrompt : on n'invente pas de donnée. » | Lisibilité, honnêteté des graphiques |
| 07:25 – 07:40 | (oral) | — | « Une règle importante : **en dessous de 7 jours de données, l'app ne conclut rien.** Elle affiche un message de patience. Moins de 7 jours, c'est du bruit, pas une tendance. » | Prudence scientifique |
| 07:40 – 08:10 | **Sommeil** (depuis l'accueil, carte « dernière nuit », ou Analyse → Sommeil) | Montrer les nuits sur l'axe horaire et les statistiques | « Le sommeil, saisi en deux heures : coucher, réveil. Les nuits sont placées sur un vrai axe horaire : on voit d'un coup d'œil la régularité. Dans le spectre bipolaire, le sommeil est un repère que les soignants regardent de près. » | Sommeil = repère clé, visualisation originale |
| 08:10 – 08:35 | **Soutien → Pratiques apaisantes** → ex. « Respiration carrée » | Lancer la pratique, montrer le cercle de respiration 5 secondes | « Huit pratiques guidées : respiration, ancrage, relaxation. Facultatives, interrompables à tout moment. Et sept articles sourcés NHS, NIMH, OMS, affichés honnêtement comme **en attente de validation clinique**. » | Ressources, honnêteté sur la validation |
| 08:35 – 08:55 | **Analyse → « Préparer un résumé pour mon soignant »** | Montrer les sections à cocher, l'option « Inclure mes notes privées » décochée, toucher « Générer le PDF » | « Enfin, le pont vers le soignant. Alex choisit la période et le contenu ; ses notes privées ne sont incluses que s'il le décide. En une seconde, un PDF à apporter au rendez-vous. » | Valeur pour le parcours de soin, contrôle de l'utilisateur |
| 08:55 – 09:00 | — | — | « Tout ce que vous venez de voir touche à des données parmi les plus sensibles qui soient. Comment les protège-t-on ? Yassine. » | Transition |

> Si l'affichage du PDF dans le navigateur n'a pas été vérifié en répétition : **montrer l'écran Rapports sans
> générer**, puis une capture du PDF préparée à l'avance.

---

## 3 bis. Option « Mon assistant » (30 s, à la place de la pratique guidée d'Amine)

À n'utiliser que si l'équipe l'a répété au moins 2 fois avec succès. Narrateur : Amine ; pilote : Ghofran.

| Action | Ce qu'Amine dit |
|---|---|
| Onglet **Parler** → nouvelle conversation → message préparé : « Je dors mal depuis une semaine et je suis à cran » | « Un espace de parole. Ici en mode démonstration : les réponses sont écrites à l'avance, et l'app l'affiche. » |
| Montrer la réponse et l'exercice suggéré | « Il reformule, pose une question, propose une pratique. Jamais de diagnostic. » |
| Message de détresse préparé (ex. « je n'ai plus envie de vivre ») → montrer la réponse fixe et le SAMU | « Et si un message évoque un danger, ce n'est pas l'IA qui répond : c'est un texte fixe, avec le numéro du SAMU. » |

⚠️ Le message de détresse est un sujet lourd devant un public : prévenir le jury d'une phrase (« nous allons simuler un message de détresse ») et rester sobre. Si l'équipe n'est pas à l'aise, montrer seulement le premier échange.

## 4. Ce que nous ne montrons pas (et pourquoi)

| Fonction | Raison |
|---|---|
| Inscription / onboarding complet | Prend 1 minute, peu de valeur démonstrative. À montrer seulement si le jury le demande. |
| Rappels | Notifications désactivées sur le web : on ne peut pas les montrer sonner. Les citer à l'oral. |
| Alertes SOS aux proches | Nécessitent un fournisseur SMS (Twilio) **non configuré** : l'envoi échoue volontairement. Ne pas déclencher. |
| Écran d'urgence | Montré en **capture** par Imene (diapo 13), pas en direct, pour ne pas cliquer sur `tel:`. |
| « Mon assistant » (onglet « Parler ») | Hors scénario de base. **Option de 30 s** (section 3 bis) seulement si l'équipe l'a répété avec succès : en mode démo, annoncé comme scripté. |
| Réglages, export, suppression de compte | À montrer uniquement en réponse à une question sur le RGPD / la confidentialité. |

---

## 5. Plans de secours

| Incident | Signe | Réaction immédiate (≤ 10 s) | Qui |
|---|---|---|---|
| Lenteur ponctuelle | Indicateur de chargement > 3 s | Continuer à parler du concept de l'écran, ne pas recliquer | Ghofran |
| Erreur réseau / API arrêtée | Message d'erreur | Phrase : « Nous passons sur notre enregistrement de ce même parcours. » → vidéo de secours | Imene lance la vidéo |
| Déconnexion (page rechargée par erreur) | Écran de connexion | Se reconnecter (identifiants mémorisés, 15 s) **ou** vidéo si < 1 min restante | Ghofran |
| PC planté / projecteur | Écran noir | Basculer sur le second appareil avec les captures `docs/screenshots/` | Imene |
| Tout échoue | — | Diapositive 7 + captures, et ajouter : « L'app et ses 143 tests sont disponibles, nous pouvons vous la montrer à la fin. » | Amine |

Phrase universelle, calme, à apprendre :
> « La technologie nous joue un tour ; c'est exactement pour ça que nous avons préparé un enregistrement du même parcours. »

**Ne jamais** s'excuser plus d'une fois, ni chercher à réparer en direct plus de 10 secondes.

### À produire par l'équipe pour le secours
- [ ] **Vidéo** de 5 minutes du scénario complet (enregistrement d'écran, sans son), stockée **en local** sur 2 appareils + clé USB.
- [ ] **Capture du PDF** généré à partir du compte démo.
- [ ] Dossier de captures `docs/screenshots/` copié sur la clé USB.

---

## 6. Checklist « démo » du jour J

- [ ] Base `demo.db` recréée la veille
- [ ] API de démo et app web de démo lancées, connectées au compte démo
- [ ] Format 390 × 844, lisible au fond de la salle (tester depuis le dernier rang)
- [ ] Aucun rechargement de page après la connexion
- [ ] Notifications, veille et mises à jour coupées ; PC sur secteur
- [ ] Vidéo de secours prête dans un onglet, captures ouvertes sur le second appareil
- [ ] Ghofran a répété les gestes 5 fois au chronomètre
- [ ] Amine connaît l'ordre des écrans par cœur (il ne regarde pas Ghofran pour savoir où en est la démo)
