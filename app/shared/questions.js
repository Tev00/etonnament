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
    text: 'Abaisser l’âge du droit de vote à 16 ans.',
    art: 'thumbs',
    options: agreeOptions('p1_1')
  },
  {
    key: 'p1_2',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Instaurer l’uniforme à l’école.',
    art: 'thumbs',
    options: agreeOptions('p1_2')
  },
  {
    key: 'p1_3',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Interdire les réseaux sociaux aux moins de 15 ans.',
    art: 'thumbs',
    options: agreeOptions('p1_3')
  },
  {
    key: 'p1_4',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Rendre obligatoire un service national universel, civil, pour tous les jeunes.',
    art: 'thumbs',
    options: agreeOptions('p1_4')
  },
  {
    key: 'p1_5',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'La violence est parfois nécessaire pour obtenir des avancées sociales.',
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
 * Thèmes des tablées (ajouté le 20 nov.) : un thème par tablée, dans l'ordre
 * — tablée 1 = premier thème, etc. Ce sont aussi les thèmes des questions 1 à
 * 9 du Pol' quiz. Une tablée au-delà de la neuvième n'a pas de thème : les
 * surfaces n'affichent alors que son numéro. `islandTheme(n)` rend '' si
 * rien n'est défini.
 */
window.ISLAND_THEMES = [
  'Les conditions d’étude',
  'L’orientation et l’accès aux études supérieures',
  'La relation entre les jeunes et les forces de l’ordre',
  'La relation des jeunes à l’autorité',
  'Les jeunes et le numérique',
  'La confiance des jeunes en leur avenir',
  'Les croyances et les valeurs des jeunes',
  'La manière dont les jeunes se font entendre',
  'La santé mentale des jeunes'
];
window.islandTheme = function (n) { return window.ISLAND_THEMES[n - 1] || ''; };

/* Nom affiché d'une tablée : 1A, 1B, 2A, 2B… 5A, 5B. En base et dans les hooks
 * la tablée reste le numéro 1..N (règles d'API, thèmes, tri) — seul l'affichage
 * change. n = 1 → « 1A », 2 → « 1B », 3 → « 2A »… `islandFromLabel` fait le
 * chemin inverse pour la saisie en régie (accepte aussi un simple numéro). */
window.islandLabel = function (n) {
  n = Number(n);
  if (!(n >= 1)) return '';
  return Math.ceil(n / 2) + (n % 2 ? 'A' : 'B');
};
window.islandFromLabel = function (txt) {
  var t = String(txt == null ? '' : txt).trim().toUpperCase();
  var m = /^(\d+)([AB])$/.exec(t);
  if (m) return (parseInt(m[1], 10) - 1) * 2 + (m[2] === 'A' ? 1 : 2);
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
 * Contenu remplacé le 20 nov. (thème jeunesse : 9 questions). Les deux
 * dernières entrées, `spare: true`, sont des questions de secours — jamais
 * jouées dans l'enchaînement normal des 9 premières, sélectionnables à la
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
    category: 'Question 1 · Les conditions d’étude',
    text: 'Qui est responsable de la construction et de l’entretien des lycées publics ?',
    options: [
      { key: 'pq1_c1', label: 'Le département' },
      { key: 'pq1_c2', label: 'La commune' },
      { key: 'pq1_c3', label: 'L’État' },
      { key: 'pq1_c4', label: 'La région' }
    ],
    correct: 'pq1_c4',
    explanation: 'Depuis les lois de décentralisation, les lycées relèvent des régions, les collèges des départements et les écoles des communes. L’État recrute et paie les enseignants.',
    source: 'Code de l’éducation, articles L. 214-6 (lycées), L. 213-2 (collèges) et L. 212-4 (écoles).'
  },
  {
    key: 'pq2',
    category: 'Question 2 · L’orientation et l’accès aux études supérieures',
    text: 'Parmi les bacheliers qui s’inscrivent en licence juste après le bac, quelle part obtient sa licence en 3 ou 4 ans ?',
    options: [
      { key: 'pq2_c1', label: '20 %' },
      { key: 'pq2_c2', label: '40 %' },
      { key: 'pq2_c3', label: '60 %' },
      { key: 'pq2_c4', label: '80 %' }
    ],
    correct: 'pq2_c2',
    explanation: '40,3 % des bacheliers 2020 inscrits en première année de licence l’ont obtenue en 3 ou 4 ans, soit 5,4 points de moins que la génération précédente.',
    source: 'Ministère de l’Enseignement supérieur, SIES, Note Flash « Parcours et réussite en licence », novembre 2025.'
  },
  {
    key: 'pq3',
    category: 'Question 3 · La relation entre les jeunes et les forces de l’ordre',
    text: 'Quelle part des Français fait confiance à la police ?',
    options: [
      { key: 'pq3_c1', label: '35 %' },
      { key: 'pq3_c2', label: '50 %' },
      { key: 'pq3_c3', label: '65 %' },
      { key: 'pq3_c4', label: '80 %' }
    ],
    correct: 'pq3_c3',
    explanation: '65 % des Français font confiance à la police, contre 45 % aux tribunaux et 15 % aux partis politiques. C’est au-dessus de la moyenne des pays de l’OCDE.',
    source: 'OCDE, Enquête sur les déterminants de la confiance dans les institutions publiques, résultats 2026 pour la France.'
  },
  {
    key: 'pq4',
    category: 'Question 4 · La relation des jeunes à l’autorité',
    text: 'Depuis quand la loi française interdit-elle explicitement aux parents les violences éducatives (fessée, gifle, humiliation) ?',
    options: [
      { key: 'pq4_c1', label: '1989' },
      { key: 'pq4_c2', label: '2005' },
      { key: 'pq4_c3', label: '2019' },
      { key: 'pq4_c4', label: 'Il n’existe aucune interdiction explicite' }
    ],
    correct: 'pq4_c3',
    explanation: 'La loi du 10 juillet 2019 a inscrit dans le Code civil que « l’autorité parentale s’exerce sans violences physiques ou psychologiques ».',
    source: 'Loi n° 2019-721 du 10 juillet 2019 relative à l’interdiction des violences éducatives ordinaires (JO du 11 juillet 2019), article 371-1 du Code civil.'
  },
  {
    key: 'pq5',
    category: 'Question 5 · Les jeunes et le numérique',
    text: 'Quelle part des étudiants français a déjà utilisé l’IA générative dans le cadre de ses études ?',
    options: [
      { key: 'pq5_c1', label: 'Environ 30 %' },
      { key: 'pq5_c2', label: 'Environ 50 %' },
      { key: 'pq5_c3', label: 'Environ 70 %' },
      { key: 'pq5_c4', label: 'Plus de 90 %' }
    ],
    correct: 'pq5_c4',
    explanation: 'Plus de neuf étudiants sur dix ont déjà utilisé l’IA générative pour leurs études, près d’un sur deux au quotidien, et 40 % reconnaissent l’avoir utilisée pour produire tout ou partie d’un devoir.',
    source: 'Ipsos pour l’EPITA, Observatoire des usages de l’IA par les étudiants, enquête du 2 au 18 janvier 2026 auprès de 1 000 étudiants.'
  },
  {
    key: 'pq6',
    category: 'Question 6 · La confiance des jeunes en leur avenir',
    text: 'Selon une enquête menée cet été auprès de 3 000 jeunes de 18 à 29 ans, quelle part estime que les responsables politiques comprennent leurs difficultés quotidiennes ?',
    options: [
      { key: 'pq6_c1', label: '10 %' },
      { key: 'pq6_c2', label: '25 %' },
      { key: 'pq6_c3', label: '45 %' },
      { key: 'pq6_c4', label: '65 %' }
    ],
    correct: 'pq6_c2',
    explanation: 'Un quart seulement des 18-29 ans jugent que les responsables politiques comprennent leurs difficultés quotidiennes, et 78 % estiment qu’ils préparent mal leur avenir.',
    source: 'Ipsos BVA pour Aix-Marseille Université (consultation Jeunesse 2027), enquête du 23 juillet au 5 août 2026 auprès de 3 030 jeunes de 18 à 29 ans.'
  },
  {
    key: 'pq7',
    category: 'Question 7 · Les croyances et les valeurs des jeunes',
    text: 'Combien d’adultes ont été baptisés dans l’Église catholique en France à Pâques 2026 ?',
    options: [
      { key: 'pq7_c1', label: 'Environ 1 300' },
      { key: 'pq7_c2', label: 'Environ 4 000' },
      { key: 'pq7_c3', label: 'Environ 13 000' },
      { key: 'pq7_c4', label: 'Environ 40 000' }
    ],
    correct: 'pq7_c3',
    explanation: '13 234 adultes ont été baptisés à Pâques 2026, plus du triple de 2016 (4 124), ainsi que plus de 8 000 adolescents. Un quart des adultes baptisés sont étudiants. Cette hausse contraste avec le recul général de la pratique catholique en France.',
    source: 'Conférence des évêques de France, enquête annuelle sur le catéchuménat, mars 2026.'
  },
  {
    key: 'pq8',
    category: 'Question 8 · La manière dont les jeunes se font entendre',
    text: 'Entre 1900 et 2006, comment les campagnes de résistance non violentes s’en sont-elles sorties, comparées aux campagnes violentes ?',
    options: [
      { key: 'pq8_c1', label: 'Elles ont réussi moitié moins souvent' },
      { key: 'pq8_c2', label: 'Elles ont réussi aussi souvent' },
      { key: 'pq8_c3', label: 'Elles ont réussi environ deux fois plus souvent' },
      { key: 'pq8_c4', label: 'Elles ont réussi dix fois plus souvent' }
    ],
    correct: 'pq8_c3',
    explanation: 'Sur plus de 300 campagnes étudiées, les campagnes non violentes ont atteint leurs objectifs dans 53 % des cas, contre 26 % pour les campagnes violentes.',
    source: 'Erica Chenoweth et Maria J. Stephan, Why Civil Resistance Works, Columbia University Press, 2011.'
  },
  {
    key: 'pq9',
    category: 'Question 9 · La santé mentale des jeunes',
    text: 'En 2024, quelle part des lycéens présente un risque important de dépression ?',
    options: [
      { key: 'pq9_c1', label: 'Environ 5 %' },
      { key: 'pq9_c2', label: 'Environ 19 %' },
      { key: 'pq9_c3', label: 'Environ 35 %' },
      { key: 'pq9_c4', label: 'Environ 50 %' }
    ],
    correct: 'pq9_c2',
    explanation: '18,9 % des lycéens présentent un risque important de dépression en 2024, contre 15,4 % en 2022. L’écart entre filles (25,7 %) et garçons (11,7 %) est d’environ 14 points.',
    source: 'Santé publique France, « La santé mentale et le bien-être des collégiens et lycéens en France hexagonale », résultats de l’enquête EnCLASS 2024, juin 2026.'
  },
  {
    key: 'pq_spare',
    spare: true,
    category: 'Question de rechange 1',
    text: 'Face à la mobilisation lycéenne, le gouvernement a annoncé le 26 octobre 2026 que Parcoursup serait remplacé. À partir de quand ?',
    options: [
      { key: 'pq_spare_c1', label: '2027' },
      { key: 'pq_spare_c2', label: '2028' },
      { key: 'pq_spare_c3', label: '2030' },
      { key: 'pq_spare_c4', label: 'Aucune date n’a été donnée' }
    ],
    correct: 'pq_spare_c2',
    explanation: 'Le gouvernement a annoncé le remplacement de Parcoursup à la rentrée 2028, avec des aménagements dès la session 2027. Un comité de lycéens et d’enseignants doit rendre ses conclusions fin novembre 2026.',
    source: 'Ministère de l’Éducation nationale, communiqué du 26 octobre 2026.'
  },
  {
    key: 'pq_spare2',
    spare: true,
    category: 'Question de rechange 2',
    text: 'Le gouvernement a annoncé un plafond du nombre d’élèves par classe de seconde. Lequel ?',
    options: [
      { key: 'pq_spare2_c1', label: '24 élèves' },
      { key: 'pq_spare2_c2', label: '28 élèves' },
      { key: 'pq_spare2_c3', label: '32 élèves' },
      { key: 'pq_spare2_c4', label: '35 élèves' }
    ],
    correct: 'pq_spare2_c2',
    explanation: 'Le plafond de 28 élèves par classe de seconde fait partie des annonces du 26 octobre 2026.',
    source: 'Ministère de l’Éducation nationale, communiqué du 26 octobre 2026.'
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
