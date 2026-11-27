"""Initial content library (exercises + educational articles).

This is *reference content*, not user data. Articles are drafts written for the MVP
with `review_status="pending_review"`: they MUST be validated by a qualified mental
health professional before a production launch (see docs/CONTENT_REVIEW.md).
"""

EXERCISES = [
    {
        "slug": "respiration-carree",
        "title": "Respiration carrée",
        "description": "Un rythme régulier en quatre temps pour ralentir doucement. Tu peux t'arrêter à tout moment.",
        "category": "breathing",
        "duration_minutes": 3,
        "breathing_pattern": {"inhale": 4, "hold": 4, "exhale": 4, "hold_after": 4},
        "steps": [
            {"text": "Installe-toi confortablement, les épaules relâchées.", "seconds": 15},
            {"text": "Suis le cercle : inspire 4 s, retiens 4 s, expire 4 s, attends 4 s.", "seconds": 150},
            {"text": "Reviens à une respiration naturelle et observe comment tu te sens.", "seconds": 15},
        ],
        "sort_order": 1,
    },
    {
        "slug": "respiration-apaisante-4-6",
        "title": "Expiration longue",
        "description": "Une expiration un peu plus longue que l'inspiration, pour un moment de calme.",
        "category": "breathing",
        "duration_minutes": 4,
        "breathing_pattern": {"inhale": 4, "hold": 0, "exhale": 6, "hold_after": 0},
        "steps": [
            {"text": "Pose une main sur ton ventre si tu le souhaites.", "seconds": 15},
            {"text": "Inspire par le nez pendant 4 s, expire lentement pendant 6 s.", "seconds": 210},
            {"text": "Laisse ta respiration reprendre son rythme.", "seconds": 15},
        ],
        "sort_order": 2,
    },
    {
        "slug": "ancrage-5-4-3-2-1",
        "title": "Ancrage 5-4-3-2-1",
        "description": "Revenir à l'instant présent en utilisant tes cinq sens.",
        "category": "grounding",
        "duration_minutes": 4,
        "steps": [
            {"text": "Nomme 5 choses que tu vois autour de toi.", "seconds": 45},
            {"text": "Remarque 4 choses que tu peux toucher.", "seconds": 45},
            {"text": "Écoute 3 sons, proches ou lointains.", "seconds": 45},
            {"text": "Identifie 2 odeurs (ou 2 odeurs que tu aimes).", "seconds": 40},
            {"text": "Remarque 1 goût dans ta bouche, ou prends une gorgée d'eau.", "seconds": 30},
        ],
        "sort_order": 3,
    },
    {
        "slug": "scan-corporel-court",
        "title": "Scan corporel court",
        "description": "Parcourir ton corps avec attention, sans chercher à changer quoi que ce soit.",
        "category": "meditation",
        "duration_minutes": 6,
        "steps": [
            {"text": "Ferme les yeux ou pose ton regard sur un point fixe.", "seconds": 20},
            {"text": "Porte ton attention sur tes pieds, puis tes jambes.", "seconds": 70},
            {"text": "Remonte vers le ventre, la poitrine, le dos.", "seconds": 80},
            {"text": "Observe tes épaules, tes bras, tes mains.", "seconds": 70},
            {"text": "Termine par la nuque, le visage, le sommet de la tête.", "seconds": 80},
            {"text": "Prends une respiration plus profonde avant de reprendre ton activité.", "seconds": 20},
        ],
        "sort_order": 4,
    },
    {
        "slug": "pleine-conscience-une-minute",
        "title": "Une minute de pleine conscience",
        "description": "Un court moment pour observer ce qui est là, sans jugement.",
        "category": "mindfulness",
        "duration_minutes": 1,
        "steps": [
            {"text": "Remarque ta respiration telle qu'elle est.", "seconds": 20},
            {"text": "Observe les pensées qui passent, comme des nuages.", "seconds": 25},
            {"text": "Note une sensation présente dans ton corps.", "seconds": 15},
        ],
        "sort_order": 5,
    },
    {
        "slug": "relaxation-musculaire-progressive",
        "title": "Relaxation musculaire progressive",
        "description": "Contracter puis relâcher différents groupes musculaires pour remarquer la détente.",
        "category": "relaxation",
        "duration_minutes": 7,
        "steps": [
            {"text": "Serre doucement les poings 5 s, puis relâche 10 s.", "seconds": 45},
            {"text": "Monte les épaules vers les oreilles 5 s, puis relâche.", "seconds": 45},
            {"text": "Plisse le visage 5 s, puis détends-le.", "seconds": 45},
            {"text": "Contracte le ventre 5 s, puis relâche.", "seconds": 45},
            {"text": "Tends les jambes et les pieds 5 s, puis relâche.", "seconds": 45},
            {"text": "Reste quelques instants à observer la sensation de détente.", "seconds": 90},
        ],
        "sort_order": 6,
    },
    {
        "slug": "rituel-du-soir",
        "title": "Rituel de préparation au sommeil",
        "description": "Quelques gestes simples pour signaler à ton corps que la journée se termine.",
        "category": "sleep",
        "duration_minutes": 8,
        "breathing_pattern": {"inhale": 4, "hold": 2, "exhale": 6, "hold_after": 0},
        "steps": [
            {"text": "Baisse la lumière et éloigne les écrans si c'est possible.", "seconds": 60},
            {"text": "Note mentalement une chose qui s'est bien passée aujourd'hui.", "seconds": 60},
            {"text": "Respire au rythme du cercle : 4 s, pause, 6 s.", "seconds": 240},
            {"text": "Laisse ton corps s'alourdir dans le lit.", "seconds": 120},
        ],
        "sort_order": 7,
    },
    {
        "slug": "observer-une-emotion",
        "title": "Accueillir une émotion",
        "description": "Nommer ce que tu ressens et lui laisser un peu de place.",
        "category": "mindfulness",
        "duration_minutes": 4,
        "steps": [
            {"text": "Quelle émotion est la plus présente en ce moment ? Nomme-la.", "seconds": 40},
            {"text": "Où la ressens-tu dans ton corps ?", "seconds": 50},
            {"text": "Respire vers cet endroit, sans chercher à la chasser.", "seconds": 90},
            {"text": "Remarque si elle a changé, même un peu.", "seconds": 40},
        ],
        "sort_order": 8,
    },
]

NHS_CYCLO = {"title": "NHS — Cyclothymia", "url": "https://www.nhs.uk/mental-health/conditions/cyclothymia/"}
NHS_BIPOLAR = {
    "title": "NHS — Bipolar disorder",
    "url": "https://www.nhs.uk/mental-health/conditions/bipolar-disorder/",
}
NIMH_BIPOLAR = {"title": "NIMH — Bipolar Disorder", "url": "https://www.nimh.nih.gov/health/topics/bipolar-disorder"}

RESOURCES = [
    {
        # Slug kept for compatibility with existing bookmarks; content covers the whole bipolar spectrum.
        "slug": "comprendre-la-cyclothymie",
        "title": "Comprendre les troubles bipolaires",
        "summary": "Ce que décrivent les professionnels de santé, du trouble bipolaire de type I à la cyclothymie.",
        "category": "understanding_cyclothymia",
        "reading_minutes": 5,
        "sources": [NIMH_BIPOLAR, NHS_BIPOLAR, NHS_CYCLO],
        "body": (
            "Les troubles bipolaires sont décrits par les professionnels de santé comme des troubles de l'humeur "
            "où alternent, sur des durées variables, des périodes d'humeur et d'énergie inhabituellement hautes "
            "et des périodes plus basses, avec souvent des moments plus stables entre les deux.\n\n"
            "## Un spectre, pas une case\n"
            "Les classifications médicales distinguent notamment le trouble bipolaire de type I, celui de type II "
            "et le trouble cyclothymique, où les variations sont plus fréquentes mais moins intenses. "
            "Chaque parcours est différent, et seul·e un·e professionnel·le de santé qualifié·e peut poser un diagnostic.\n\n"
            "## Ce que l'on observe souvent\n"
            "- Des changements de sommeil, d'énergie ou d'activité\n"
            "- Une motivation, une concentration ou une irritabilité qui varient\n"
            "- Des habitudes quotidiennes qui se modifient\n\n"
            "## Ce que MoodBalance fait, et ne fait pas\n"
            "L'application t'aide à garder une trace de ces dimensions et à repérer ce qui change par rapport à tes "
            "habitudes. Elle ne pose aucun diagnostic et ne détecte pas d'épisode : tes observations sont un support "
            "pour en parler avec ton ou ta professionnel·le de santé.\n\n"
            "## Ce qui peut aider\n"
            "- Un suivi régulier avec un·e professionnel·le de santé mentale\n"
            "- Un sommeil et des rythmes aussi réguliers que possible\n"
            "- Un plan de soutien préparé à l'avance, avec ton soignant\n"
            "- Le soutien de proches informés"
        ),
    },
    {
        "slug": "observer-son-humeur",
        "title": "Observer son humeur sans se juger",
        "summary": "Pourquoi noter son humeur régulièrement, et comment le faire avec bienveillance.",
        "category": "mood_awareness",
        "reading_minutes": 3,
        "sources": [NHS_CYCLO],
        "body": (
            "Noter son humeur, c'est un peu comme tenir un carnet de bord : cela permet de repérer des "
            "rythmes qu'on ne voit pas toujours au quotidien.\n\n"
            "## Quelques repères\n"
            "- Il n'y a pas de « bonne » ou de « mauvaise » note\n"
            "- Une observation courte vaut mieux que pas d'observation\n"
            "- Tu peux personnaliser les mots de l'échelle pour qu'ils te ressemblent\n\n"
            "## Et si j'oublie ?\n"
            "Ce n'est pas grave. Le suivi n'a pas besoin d'être parfait pour être utile."
        ),
    },
    {
        "slug": "prendre-soin-de-ses-emotions",
        "title": "Prendre soin de ses émotions",
        "summary": "Nommer, accueillir et exprimer ses émotions au quotidien.",
        "category": "emotional_wellbeing",
        "reading_minutes": 3,
        "sources": [
            {
                "title": "WHO — Mental health: strengthening our response",
                "url": "https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response",
            }
        ],
        "body": (
            "Mettre des mots sur ce que l'on ressent est une première étape pour mieux le comprendre.\n\n"
            "## Pistes simples\n"
            "- Écrire quelques lignes dans ton journal\n"
            "- Parler à une personne de confiance\n"
            "- Prendre une pause de respiration quand c'est intense\n\n"
            "Ces activités sont des soutiens au bien-être, pas des traitements."
        ),
    },
    {
        "slug": "sommeil-et-bien-etre",
        "title": "Sommeil et bien-être mental",
        "summary": "Le lien entre régularité du sommeil et équilibre au quotidien.",
        "category": "sleep_mental_wellness",
        "reading_minutes": 4,
        "sources": [
            {
                "title": "NHS Every Mind Matters — Sleep",
                "url": "https://www.nhs.uk/every-mind-matters/mental-health-issues/sleep/",
            },
            NIMH_BIPOLAR,
        ],
        "body": (
            "Le sommeil et l'humeur sont souvent liés. Beaucoup de personnes remarquent que des changements "
            "de sommeil accompagnent des changements d'humeur ou d'énergie.\n\n"
            "## Habitudes souvent recommandées\n"
            "- Des horaires de coucher et de lever réguliers\n"
            "- Une lumière tamisée le soir\n"
            "- Limiter les écrans avant de dormir\n\n"
            "Si ton sommeil change beaucoup, parles-en à un·e professionnel·le de santé."
        ),
    },
    {
        "slug": "petites-habitudes",
        "title": "Les petites habitudes qui comptent",
        "summary": "Construire une routine réaliste, à ton rythme.",
        "category": "healthy_habits",
        "reading_minutes": 3,
        "sources": [
            {
                "title": "NHS — 5 steps to mental wellbeing",
                "url": "https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/",
            }
        ],
        "body": (
            "Une routine n'a pas besoin d'être ambitieuse pour être utile.\n\n"
            "## Idées\n"
            "- Bouger un peu chaque jour, à ta façon\n"
            "- Garder du lien avec les autres\n"
            "- Prendre des moments pour toi\n\n"
            "Choisis une seule habitude à la fois, et ajuste-la quand tu en as besoin."
        ),
    },
    {
        "slug": "gerer-le-stress",
        "title": "Gérer le stress au quotidien",
        "summary": "Reconnaître les signes du stress et quelques outils pour souffler.",
        "category": "stress_management",
        "reading_minutes": 3,
        "sources": [
            {
                "title": "NHS — Breathing exercises for stress",
                "url": "https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/",
            }
        ],
        "body": (
            "Le stress est une réaction normale, mais quand il dure, il peut peser sur le sommeil et l'humeur.\n\n"
            "## Outils\n"
            "- Les exercices de respiration de la bibliothèque Bien-être\n"
            "- Découper une tâche en petites étapes\n"
            "- Noter ce qui t'inquiète pour le mettre à distance\n\n"
            "Si le stress devient envahissant, un·e professionnel·le peut t'accompagner."
        ),
    },
    {
        "slug": "preparer-son-rendez-vous",
        "title": "Préparer un rendez-vous avec un professionnel de santé",
        "summary": "Comment utiliser tes données de suivi pour faciliter l'échange.",
        "category": "healthcare_communication",
        "reading_minutes": 4,
        "sources": [
            {
                "title": "NIMH — Tips for talking with your health care provider",
                "url": "https://www.nimh.nih.gov/health/publications/tips-for-talking-with-your-health-care-provider",
            }
        ],
        "body": (
            "Arriver à un rendez-vous avec quelques notes peut rendre l'échange plus simple.\n\n"
            "## Avant le rendez-vous\n"
            "- Génère un résumé PDF depuis l'écran Rapports (tu choisis ce qu'il contient)\n"
            "- Note 2 ou 3 questions que tu souhaites poser\n"
            "- Repère les changements récents qui t'ont marqué·e\n\n"
            "## Pendant\n"
            "Tu restes libre de partager ou non ton résumé. MoodBalance ne l'envoie jamais à personne."
        ),
    },
]
