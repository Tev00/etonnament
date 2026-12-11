/* Étonnamment d'accord — annexe A : mission d'entrée (« Questionnaire | Intro »).
 *
 * Les libellés vivent ici et NON en base : la base ne stocke que des clés
 * (`p1_1_c2`), ce qui permet de corriger une faute de frappe le soir même
 * sans toucher aux réponses déjà enregistrées (spec §1.2).
 *
 * Ne jamais réutiliser ni renuméroter une clé après le début de l'événement :
 * les réponses déjà en base pointeraient sur un autre libellé.
 *
 * Contenu entièrement remplacé le 12 oct. pour le second événement (contenu
 * de l'événement 1 — q1..q7 — abandonné, base vidée avant ce changement).
 * Deux parties, deux types de question :
 * - `type: 'choice'` — échelle de Likert à 5 degrés, affichée en ligne
 *   (`.options.likert`, comme pour `FEEDBACK`).
 * - `type: 'scale'` — curseur continu 0-100 (thermomètre). Pas d'`options` ;
 *   `scaleLabels` ne sert qu'à l'affichage (positions 0/50/100 sous le
 *   curseur), la valeur enregistrée est le nombre choisi, en texte.
 *
 * ⚠️ Plus aucune question ne nourrit l'algorithme d'affectation des îlots
 * (spec §5, `server/pb_hooks/assign-island.pb.js`, qui cherchait `q4`/`q6`
 * par clé en dur) : ces clés n'existent plus. L'algorithme ne plante pas —
 * `same4`/`same6` restent à 0 pour tout le monde — mais il n'équilibre plus
 * que par taille d'îlot, sans dimension de diversité. Pareil pour la
 * consigne de rencontre ci-dessous, réparée en pointant vers deux questions
 * réelles de ce nouveau jeu ; à confirmer/ajuster avec Paul.
 */

// Échelle d'accord partagée par plusieurs questions ci-dessous — définie une
// seule fois pour que le texte reste identique partout où elle est réutilisée
// (évite qu'une des copies dérive après une correction de faute de frappe).
var AGREE_SCALE = [
  { label: 'Pas du tout d’accord' },
  { label: 'Plutôt pas d’accord' },
  { label: 'Ni l’un ni l’autre' },
  { label: 'Plutôt d’accord' },
  { label: 'Tout à fait d’accord' }
];

function agreeOptions(prefix) {
  return AGREE_SCALE.map(function (o, i) {
    return { key: prefix + '_c' + (i + 1), label: o.label };
  });
}

window.QUESTIONS = [
  // --- Partie 1 : 5 propositions qui circulent dans le débat public -------
  {
    key: 'p1_1',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Mieux vaut un emploi mal payé que pas d’emploi du tout.',
    // Sous-thème lié : rang 1 de ISLAND_THEMES. Repère national : pas encore affiché.
    themeRank: 1,
    nationalRef: 'Pas de sondage représentatif sur cette formulation : la projection montre la répartition de la salle seule.',
    art: 'thumbs',
    options: agreeOptions('p1_1')
  },
  {
    key: 'p1_2',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Les personnes qui travaillent devraient être prioritaires pour obtenir un logement social.',
    // Sous-thème lié : rang 2 de ISLAND_THEMES. Repère national : pas encore affiché.
    themeRank: 2,
    nationalRef: 'Pas de sondage récent : salle seule. Repère pour le facilitateur : une proposition de loi visant à inscrire les personnes en activité professionnelle parmi les publics prioritaires du logement social a été examinée à l’Assemblée nationale (17e législature, rapport n° 865, commission des affaires économiques). La loi n° 2026-553 du 29 juin 2026 facilite par ailleurs l’accès au logement social des seuls travailleurs des services publics.',
    art: 'thumbs',
    options: agreeOptions('p1_2')
  },
  {
    key: 'p1_3',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'L’obligation de 15 heures d’activité par semaine pour toucher le RSA est une bonne mesure.',
    // Sous-thème lié : rang 3 de ISLAND_THEMES. Repère national : pas encore affiché.
    themeRank: 3,
    nationalRef: '80 % des Français favorables à un RSA conditionné à 15 à 20 heures d’activité par semaine (Ifop pour le JDD, mars 2022, avant l’entrée en vigueur de la mesure).',
    art: 'thumbs',
    options: agreeOptions('p1_3')
  },
  {
    key: 'p1_4',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Il faut répartir les élèves entre les collèges pour mélanger les milieux sociaux, même contre le choix des familles.',
    // Sous-thème lié : rang 4 de ISLAND_THEMES. Repère national : pas encore affiché.
    themeRank: 4,
    nationalRef: 'Pas de sondage représentatif sur cette formulation : salle seule.',
    art: 'thumbs',
    options: agreeOptions('p1_4')
  },
  {
    key: 'p1_5',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Pour rendre un quartier plus mixte, il faut accepter d’y démolir des logements sociaux pour attirer d’autres habitants.',
    // Sous-thème lié : rang 5 de ISLAND_THEMES. Repère national : pas encore affiché.
    themeRank: 5,
    nationalRef: 'Pas de sondage représentatif sur cette formulation : salle seule.',
    art: 'thumbs',
    options: agreeOptions('p1_5')
  },

  // --- Partie 2 : thermomètres + espoir de coopération ---------------------
  {
    key: 'p2_a',
    section: 'Partie 2',
    type: 'scale',
    art: 'faces',
    text: 'Sur une échelle de 0 à 100, quel sentiment éprouvez-vous envers les personnes qui font partie d’un camp politique auquel vous vous opposez ?',
    scaleLabels: { min: '0 — très froid, défavorable', mid: '50 — ni chaleureux ni froid', max: '100 — très chaleureux, favorable' }
  },
  {
    // Le thermomètre inversé — même échelle, l'autre sens.
    key: 'p2_b',
    section: 'Partie 2',
    sectionIntro: 'Le thermomètre inversé.',
    type: 'scale',
    art: 'faces',
    text: 'Selon vous, quel sentiment les personnes de ce camp éprouvent-elles envers les personnes comme vous ?',
    scaleLabels: { min: '0 — très froid, défavorable', mid: '50 — ni chaleureux ni froid', max: '100 — très chaleureux, favorable' }
  },
  {
    key: 'p2_c',
    section: 'Partie 2',
    sectionIntro: 'L’espoir de coopération.',
    type: 'choice',
    art: 'faces',
    text: 'Je pense qu’il est possible de travailler avec les gens du camp adverse pour trouver les meilleures solutions à nos plus grands problèmes.',
    options: agreeOptions('p2_c')
  },

  // --- Partie 3 : le constat, sur le thème de SA tablée --------------------
  // Texte libre, posé APRÈS l'affectation à une tablée : le texte contient
  // `{theme}`, remplacé côté participant par `islandTheme(sa tablée)`. La
  // tablée est attribuée juste avant (Partie 1 et 2 → hook assign-island),
  // d'où `needsTable`. La réponse est stockée telle quelle dans
  // `entry_answers.choice`. Hors de l'affinité (le hook ne lit que p1_*) et
  // hors du projeté « Questionnaire | Intro » (pas d'options à compter).
  {
    key: 'p3_a',
    section: 'Partie 3',
    type: 'text',
    needsTable: true,
    max: 600,
    placeholder: 'Quelques phrases suffisent.',
    text: 'Vous avez été assigné au thème : {theme}. Quel est selon vous le problème le plus important sur ce sujet ? Quel constat avez-vous ?'
  }
];

/* Consigne de rencontre (spec §6.2) : on tire une des deux clés ci-dessous et
 * on affiche la réponse donnée. Calculé côté client, rien n'est stocké.
 * ⚠️ Repointé le 12 oct. vers deux questions à choix de ce nouveau jeu (les
 * deux thermomètres, p2_a/p2_b, sont numériques — mauvais candidats pour un
 * « trouvez quelqu'un qui a répondu comme vous », qui a besoin d'une vraie
 * égalité de clé). Choix par défaut, à confirmer avec Paul. */
window.CONSIGNE_QUESTIONS = ['p1_1', 'p2_c'];

/* ---------------------------------------------------------------------------
 * Annexe B : questionnaire de clôture (« Questionnaire | Fin »).
 *
 * Contenu entièrement remplacé le 12 oct. pour le second événement (comme
 * `QUESTIONS` plus haut — l'ancien F1-F6 est abandonné).
 *
 * ⚠️ F1/F2/F3 sont les trois questions de la Partie 2 de la mission d'entrée
 * (p2_a/p2_b/p2_c, thermomètres + espoir de coopération), reposées ICI mot
 * pour mot, échelle identique — c'est une VRAIE mesure avant/après sur les
 * trois, pas juste sur F3 comme l'ancien F2↔Q3. Si vous éditez l'une des
 * trois ici, éditez son double dans `QUESTIONS` pareil, ou la comparaison ne
 * veut plus rien dire. F4-F7 sont neufs, pas de mesure avant/après dessus.
 *
 * Rien n'est en base : `feedback.answers` est un json indexé par ces clés.
 * Trois types de question ici : `'scale'` (curseur, comme la mission —
 * F1/F2 sur 0-100, F5 sur 0-10, chacune avec ses propres bornes), `'choice'`
 * (boutons, en ligne dès que l'échelle fait 5 — F3/F4), `'text'` (libre,
 * F6/F7).
 */
window.FEEDBACK = [
  {
    // Miroir mot pour mot de p2_a (QUESTIONS, Partie 2).
    key: 'f1',
    type: 'scale',
    art: 'faces',
    text: 'Sur une échelle de 0 à 100, quel sentiment éprouvez-vous envers les personnes qui font partie d’un camp politique auquel vous vous opposez ?',
    scaleMin: 0,
    scaleMax: 100,
    scaleLabels: { min: '0 — très froid, défavorable', mid: '50 — ni chaleureux ni froid', max: '100 — très chaleureux, favorable' }
  },
  {
    // Miroir mot pour mot de p2_b.
    key: 'f2',
    type: 'scale',
    art: 'faces',
    text: 'Le thermomètre inversé — selon vous, quel sentiment les personnes de ce camp éprouvent-elles envers les personnes comme vous ?',
    scaleMin: 0,
    scaleMax: 100,
    scaleLabels: { min: '0 — très froid, défavorable', mid: '50 — ni chaleureux ni froid', max: '100 — très chaleureux, favorable' }
  },
  {
    // Miroir mot pour mot de p2_c, même échelle d'accord à 5 degrés.
    key: 'f3',
    type: 'choice',
    art: 'faces',
    text: 'L’espoir de coopération — je pense qu’il est possible de travailler avec les gens du camp adverse pour trouver les meilleures solutions à nos plus grands problèmes.',
    options: agreeOptions('f3')
  },
  {
    key: 'f4',
    type: 'choice',
    text: 'Ce soir, j’ai soutenu au moins une proposition que j’aurais rejetée en arrivant.',
    options: [
      { key: 'f4_c1', label: 'Oui' },
      { key: 'f4_c2', label: 'Non' }
    ]
  },
  {
    // Score de recommandation (NPS) — échelle 0-10, pas 0-100.
    key: 'f5',
    type: 'scale',
    text: 'Sur une échelle de 0 à 10, recommanderiez-vous cette soirée à un proche ?',
    scaleMin: 0,
    scaleMax: 10,
    scaleLabels: { min: '0 — pas probable du tout', mid: '5', max: '10 — extrêmement probable' }
  },
  {
    key: 'f6',
    type: 'text',
    text: 'Qu’avez-vous le plus apprécié ?',
    placeholder: 'Une ligne suffit.',
    max: 400
  },
  {
    key: 'f7',
    type: 'text',
    text: 'Qu’est-ce qui pourrait mieux faire fonctionner ?',
    placeholder: 'Même une petite chose.',
    max: 400
  }
];

/* ---------------------------------------------------------------------------
 * Thèmes des tablées (révisé le 11 déc.) : un thème par NUMÉRO — 1A et 1B
 * partagent le premier thème, 2A et 2B le deuxième, etc. L'ordre des tablées
 * est 1A, 2A, 3A, 4A, 5A, puis 1B, 2B, 3B, 4B, 5B (et 1C… au-delà) : la
 * tablée n°1 en base est 1A, la 6 est 1B (voir `islandLabel` plus bas). Une
 * tablée au-delà de la quinzième n'a pas de lettre prévue : on continue
 * l'alphabet. `islandTheme(n)` rend '' si rien n'est défini. Les catégories du
 * Pol' quiz (`POLQUIZ[].category`) sont du texte libre, indépendant de cette
 * liste.
 */
window.ISLAND_THEMES = [
  'Trouver sa place dans le travail',
  'Avoir un toit et le garder',
  'Demander de l’aide',
  'Ce que l’école nous a donné, ou pas',
  'Vivre dans son quartier'
];

/* Phrase de lancement des vécus, dans le même ordre que `ISLAND_THEMES` :
 * l'invitation à raconter une expérience vécue sur le sous-thème. Pas encore
 * affichée — `islandPrompt(n)` la rend pour la tablée n (comme `islandTheme`). */
window.ISLAND_THEME_PROMPTS = [
  'Racontez un moment où une porte du travail s’est ouverte, ou fermée, pour vous ou pour quelqu’un que vous connaissez.',
  'Racontez une période où se loger a été difficile, pour vous ou pour quelqu’un autour de vous.',
  'Racontez une démarche pour obtenir une aide ou un droit : ce qui a aidé, ce qui a bloqué.',
  'Racontez un moment de votre scolarité, ou de celle d’un proche, où l’avenir s’est joué.',
  'Racontez ce qui vous attache à votre quartier, ou ce qui vous donne envie d’en partir.'
];
window.islandPrompt = function (n) {
  n = Number(n);
  return n >= 1 ? (window.ISLAND_THEME_PROMPTS[(n - 1) % window.ISLAND_THEME_PROMPTS.length] || '') : '';
};
window.islandTheme = function (n) {
  n = Number(n);
  return n >= 1 ? (window.ISLAND_THEMES[(n - 1) % window.ISLAND_THEMES.length] || '') : '';
};

/* Nom affiché d'une tablée : 1A, 2A, 3A, 4A, 5A, 1B, 2B… 5B. En base et dans
 * les hooks la tablée reste le numéro 1..N (règles d'API, tri) — seul
 * l'affichage change. n = 1 → « 1A », 2 → « 2A », 6 → « 1B », 7 → « 2B ».
 * `islandFromLabel` fait le chemin inverse pour la saisie en régie (accepte
 * aussi un simple numéro). */
window.islandLabel = function (n) {
  n = Number(n);
  if (!(n >= 1)) return '';
  var per = window.ISLAND_THEMES.length;
  return (((n - 1) % per) + 1) + String.fromCharCode(65 + Math.floor((n - 1) / per));
};
window.islandFromLabel = function (txt) {
  var t = String(txt == null ? '' : txt).trim().toUpperCase();
  var m = /^(\d+)([A-Z])$/.exec(t);
  var per = window.ISLAND_THEMES.length;
  if (m) {
    var num = parseInt(m[1], 10);
    if (num < 1 || num > per) return NaN;
    return (m[2].charCodeAt(0) - 65) * per + num;
  }
  return /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
};

/* ---------------------------------------------------------------------------
 * Annexe C : « Pol' quiz » — entre Îlots et Propositions.
 *
 * Contenu entièrement remplacé le 12 oct. (format jeu, avec sources) et
 * mécanique revue le même jour : la régie mène le tempo, plus l'îlot. Une
 * réponse par îlot (le « scribe » de la tablée répond pour tous), mais
 * QUELLE question est à l'écran est décidé par `session.polquiz_question` +
 * `polquiz_phase` ('question' | 'reveal'), pas par la progression de
 * l'îlot — voir app/index.html et spec §2.6 (révisée).
 *
 * `correct` = la clé d'option exacte. `explanation`/`source` ne s'affichent
 * qu'en phase `reveal`. `category` est le petit sous-titre de la question
 * (« Question N · … »).
 *
 * Contenu remplacé le 11 déc. (sous-thèmes travail / logement / aide / école /
 * quartier : 5 questions, une par rang de `ISLAND_THEMES`). Les trois questions
 * de rechange ne l'ont PAS été : elles datent du thème fiscalité (voir plus bas).
 * `facilitatorNote` (facultatif) : note réservée à la régie.
 *
 * Contenu remplacé le 4 déc. (thème fiscalité : 5 questions, une par paire de
 * tablées, dans l'ordre des thèmes). Les deux questions de rechange ci-dessous
 * sont désormais trois (pq_spare, pq_spare2, pq_spare3), refaites le 4 déc.
 * Précédent : 20 nov. (thème jeunesse : 9 questions). Les deux
 * dernières entrées, `spare: true`, sont des questions de secours — jamais
 * jouées dans l'enchaînement normal des questions principales, sélectionnables à la
 * main par la régie (un bouton chacune) si besoin (exæquo, question qui
 * tombe à plat). Les sources sont citées question par question
 * (`source`), à la révélation.
 *
 * ⚠️ Les clés (`pq1_c3`…) sont réutilisées avec un autre contenu : vider
 * `polquiz_answers` avant l'événement, sinon d'anciennes réponses pointeraient
 * sur le nouveau libellé.
 */
window.POLQUIZ = [
  {
    key: 'pq1',
    category: 'Question 1 · Trouver sa place dans le travail',
    text: 'À CV identique, de combien baissent les chances d’être rappelé par un recruteur quand le prénom et le nom ont une consonance maghrébine ?',
    options: [
      { key: 'pq1_c1', label: '12 %' },
      { key: 'pq1_c2', label: '31 %' },
      { key: 'pq1_c3', label: '47 %' },
      { key: 'pq1_c4', label: '64 %' }
    ],
    correct: 'pq1_c2',
    explanation: 'Les candidatures dont l’identité suggère une origine maghrébine ont 31,5 % de chances en moins d’être contactées par les recruteurs, à qualité égale. Pour obtenir autant de réponses positives, il faut envoyer en moyenne 1,5 fois plus de candidatures. L’écart est plus faible, sans disparaître, dans les métiers les plus qualifiés. Le test a porté sur 9 600 candidatures envoyées à 2 400 offres d’emploi entre décembre 2019 et avril 2021.',
    source: 'Dares Analyses, « Discrimination à l’embauche des personnes d’origine supposée maghrébine », 2021 (testing ISM Corum et Institut des politiques publiques) ; Note IPP n° 76.'
  },
  {
    key: 'pq2',
    category: 'Question 2 · Avoir un toit et le garder',
    text: 'Parmi les personnes sans domicile, combien ont un emploi ?',
    options: [
      { key: 'pq2_c1', label: 'Une sur 4' },
      { key: 'pq2_c2', label: 'Une sur 8' },
      { key: 'pq2_c3', label: 'Une sur 15' },
      { key: 'pq2_c4', label: 'Une sur 40' }
    ],
    correct: 'pq2_c1',
    explanation: 'Début 2012, un quart des adultes sans domicile qui fréquentaient les services d’aide occupaient un emploi, et deux sur cinq étaient au chômage. Neuf sur dix avaient déjà travaillé au cours de leur vie. Ce sont souvent des emplois peu qualifiés et précaires.',
    // Réservé à la régie (jamais projeté ni envoyé aux téléphones).
    facilitatorNote: 'Une nouvelle enquête de l’Insee et de la Drees a été menée en 2025, et ses résultats étaient attendus en 2026. S’ils sont publiés avant le 15 décembre, mettre à jour le chiffre.',
    source: 'Insee, « Les sans-domicile et l’emploi », enquête Sans-domicile 2012 (publication 2014).'
  },
  {
    key: 'pq3',
    category: 'Question 3 · Demander de l’aide',
    text: 'En 2020, 17 % des habitants des Hauts-de-France vivaient sous le seuil de pauvreté. Sans les impôts et les prestations sociales, quelle part y vivrait ?',
    options: [
      { key: 'pq3_c1', label: '19 %' },
      { key: 'pq3_c2', label: '22 %' },
      { key: 'pq3_c3', label: '24 %' },
      { key: 'pq3_c4', label: '27 %' }
    ],
    correct: 'pq3_c4',
    explanation: 'Avant redistribution, 26,8 % de la population des Hauts-de-France pourrait être sous le seuil de pauvreté, le taux le plus élevé des régions de métropole. Après impôts et prestations, ce taux tombe à 17,2 % : la redistribution sort de la pauvreté près d’un habitant sur dix.',
    source: 'Insee Analyses Hauts-de-France n° 159, « Les multiples visages de la pauvreté dans les Hauts-de-France », octobre 2023.'
  },
  {
    key: 'pq4',
    category: 'Question 4 · Ce que l’école nous a donné, ou pas',
    text: 'La collectivité dépense en moyenne 12 250 € par an pour un étudiant à l’université. Combien dépense-t-elle pour un élève de classe préparatoire aux grandes écoles ?',
    options: [
      { key: 'pq4_c1', label: '8 500 €' },
      { key: 'pq4_c2', label: '13 500 €' },
      { key: 'pq4_c3', label: '18 500 €' },
      { key: 'pq4_c4', label: '23 500 €' }
    ],
    correct: 'pq4_c3',
    explanation: 'En 2023, la dépense moyenne est de 18 560 € pour un élève de classe préparatoire, 16 730 € pour un étudiant de BTS et 12 250 € pour un étudiant à l’université (données provisoires).',
    source: 'Ministère de l’Éducation nationale, DEPP, Repères et références statistiques 2025, chapitre 10.'
  },
  {
    key: 'pq5',
    category: 'Question 5 · Vivre dans son quartier',
    text: 'Dans le quartier prioritaire Lille Secteur Sud, où nous sommes, quelle part des habitants vit sous le seuil de pauvreté ?',
    options: [
      { key: 'pq5_c1', label: '31 %' },
      { key: 'pq5_c2', label: '46 %' },
      { key: 'pq5_c3', label: '54 %' },
      { key: 'pq5_c4', label: '63 %' }
    ],
    correct: 'pq5_c2',
    explanation: '46,1 % des habitants du quartier vivent sous le seuil de pauvreté, contre 24,2 % sur l’ensemble des communes qu’il couvre (Lille, Loos, Faches-Thumesnil, Lezennes) et 19,3 % dans la Métropole européenne de Lille. Avec environ 53 000 habitants, c’est l’un des quartiers prioritaires les plus peuplés de France.',
    source: 'Insee, FiLoSoFi, fiche Revenus du quartier prioritaire Secteur Sud (SIG Ville, édition 2023) ; Insee Analyses Hauts-de-France n° 178.'
  },
  {
    key: 'pq_spare',
    spare: true,
    category: 'Question de rechange 1 · La charge de la dette',
    text: 'Combien l’État prévoit-il de payer en intérêts de sa dette en 2027 ?',
    options: [
      { key: 'pq_spare_c1', label: '9 Md€' },
      { key: 'pq_spare_c2', label: '31 Md€' },
      { key: 'pq_spare_c3', label: '61 Md€' },
      { key: 'pq_spare_c4', label: '91 Md€' }
    ],
    correct: 'pq_spare_c4',
    explanation: 'La charge des intérêts devrait atteindre 91,2 milliards d’euros en 2027, contre 79,2 milliards en 2026 : davantage que tout le budget de l’Éducation nationale (89,1 milliards d’euros), autant d’argent qui ne peut financer ni services publics ni baisses d’impôts.',
    source: 'Projet de loi de finances pour 2027 (vie-publique.fr).'
  },
  {
    key: 'pq_spare2',
    spare: true,
    category: 'Question de rechange 2 · La flat tax',
    text: 'Depuis 2018, la flat tax impose à 30 % tout compris les revenus de l’épargne des ménages (dividendes, intérêts, plus-values). Qu’ont constaté les évaluations officielles ?',
    options: [
      { key: 'pq_spare2_c1', label: 'Une forte hausse de l’investissement' },
      { key: 'pq_spare2_c2', label: 'Une forte hausse des dividendes versés, sans effet identifié sur l’investissement' },
      { key: 'pq_spare2_c3', label: 'Une baisse des dividendes' },
      { key: 'pq_spare2_c4', label: 'Un doublement des recettes' }
    ],
    correct: 'pq_spare2_c2',
    explanation: 'Les dividendes versés aux ménages ont augmenté de 60 % en 2018, pour atteindre 23,2 milliards d’euros, sans effet identifié sur l’investissement.',
    source: 'France Stratégie, Comité d’évaluation des réformes de la fiscalité du capital, rapports 2020 à 2023.'
  },
  {
    key: 'pq_spare3',
    spare: true,
    category: 'Question de rechange 3 · Les prélèvements obligatoires',
    text: 'Quel pays de l’Union européenne a le taux de prélèvements obligatoires le plus élevé en 2025 ?',
    options: [
      { key: 'pq_spare3_c1', label: 'Le Danemark' },
      { key: 'pq_spare3_c2', label: 'La Suède' },
      { key: 'pq_spare3_c3', label: 'La France' },
      { key: 'pq_spare3_c4', label: 'La Belgique' }
    ],
    correct: 'pq_spare3_c3',
    explanation: '46,0 % du PIB en France, contre 40,7 % en moyenne dans l’Union européenne (43,6 % selon la méthode nationale de l’Insee).',
    source: 'Eurostat, octobre 2026 ; Insee, comptes nationaux 2025.'
  }
];

/* Consigne affichée une fois, avant la première question (participant et
 * projection). Le "une minute" ici est le temps de concertation à la table
 * avant de répondre — distinct du minuteur de 30 s affiché une fois la
 * question lancée (c'est une mise en ambiance, pas une horloge unique). */
window.POLQUIZ_INTRO = 'Place au Pol’ quiz ! Désignez le scribe de votre tablée : ' +
  'c’est lui qui répond, et c’est lui qui notera vos idées tout au long de la ' +
  'soirée. Pour chaque question, vous avez une minute pour vous mettre d’accord.';

// Durée du minuteur visuel par question, en secondes (spec §2.6).
window.POLQUIZ_COUNTDOWN = 30;
