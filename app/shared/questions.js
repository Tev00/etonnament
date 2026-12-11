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
    text: 'Instaurer un impôt minimum de 2 % sur les patrimoines de plus de 100 millions d’euros (taxe Zucman).',
    art: 'thumbs',
    options: agreeOptions('p1_1')
  },
  {
    key: 'p1_2',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Augmenter la taxe carbone sur les carburants et le chauffage pour lutter contre le changement climatique.',
    art: 'thumbs',
    options: agreeOptions('p1_2')
  },
  {
    key: 'p1_3',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Faire payer l’impôt sur le revenu à tous les ménages, même de façon symbolique.',
    art: 'thumbs',
    options: agreeOptions('p1_3')
  },
  {
    key: 'p1_4',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Baisser les impôts, quitte à réduire les services publics.',
    art: 'thumbs',
    options: agreeOptions('p1_4')
  },
  {
    key: 'p1_5',
    section: 'Partie 1',
    sectionIntro: 'Voici des propositions qui circulent dans le débat public :',
    type: 'choice',
    text: 'Taxer à 100 % la part d’un héritage qui dépasse 12 millions d’euros.',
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
  'La taxation des grandes fortunes',
  'La fiscalité de l’héritage',
  'La répartition de l’impôt entre les ménages',
  'L’utilisation de l’argent public',
  'Les taxes sur la consommation et l’énergie'
];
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
    category: 'Question 1 · La taxation des grandes fortunes',
    text: 'Le patrimoine cumulé des 500 plus grandes fortunes professionnelles de France représente environ quelle part de tout ce que le pays produit en un an (son PIB) ?',
    options: [
      { key: 'pq1_c1', label: '5 %' },
      { key: 'pq1_c2', label: '15 %' },
      { key: 'pq1_c3', label: '35 %' },
      { key: 'pq1_c4', label: '75 %' }
    ],
    correct: 'pq1_c3',
    explanation: 'Ces 500 fortunes totalisent 1 076 milliards d’euros en 2026, pour un PIB de 2 991 milliards d’euros en 2025, soit environ 36 %. Ce patrimoine a été multiplié par 6,6 entre 2003 et 2025. Il est constitué surtout de parts d’entreprises.',
    source: 'Classement Challenges 2026 ; Insee, comptes de la Nation 2025 ; Observatoire des inégalités, juin 2026.'
  },
  {
    key: 'pq2',
    category: 'Question 2 · La fiscalité de l’héritage',
    text: '74 % des Français souhaitent baisser les droits de succession. Après avoir reçu des explications sur leur fonctionnement réel, quelle part maintient ce souhait ?',
    options: [
      { key: 'pq2_c1', label: '14 %' },
      { key: 'pq2_c2', label: '44 %' },
      { key: 'pq2_c3', label: '64 %' },
      { key: 'pq2_c4', label: '74 %' }
    ],
    correct: 'pq2_c2',
    explanation: 'Une fois informés du niveau réel des droits, seuls 44 % maintiennent leur souhait de baisse. Moins d’une succession sur deux donne lieu au paiement de droits, et chaque enfant peut recevoir 100 000 euros de chacun de ses parents sans en payer.',
    source: 'YouGov pour MoneyVox, octobre 2025 ; article 779 du Code général des impôts (BOFiP, BOI-ENR-DMTG-10-50-20).'
  },
  {
    key: 'pq3',
    category: 'Question 3 · La répartition de l’impôt entre les ménages',
    text: 'Quelle part des foyers fiscaux paie l’impôt sur le revenu ?',
    options: [
      { key: 'pq3_c1', label: '27 %' },
      { key: 'pq3_c2', label: '47 %' },
      { key: 'pq3_c3', label: '67 %' },
      { key: 'pq3_c4', label: '87 %' }
    ],
    correct: 'pq3_c2',
    explanation: 'En 2025, 20,1 millions de foyers ont payé l’impôt sur le revenu, soit 47,7 % des foyers fiscaux, la proportion la plus élevée depuis 2012. Les 10 % de foyers aux revenus les plus élevés paient 73 % de cet impôt. Tous les ménages paient en revanche la TVA et la CSG.',
    source: 'DGFiP Statistiques n° 53, 10 novembre 2026.'
  },
  {
    key: 'pq4',
    category: 'Question 4 · L’utilisation de l’argent public',
    text: 'Quelle part du budget de l’Éducation nationale sert en réalité à payer les retraites des fonctionnaires ?',
    options: [
      { key: 'pq4_c1', label: '5 %' },
      { key: 'pq4_c2', label: '12 %' },
      { key: 'pq4_c3', label: '22 %' },
      { key: 'pq4_c4', label: '32 %' }
    ],
    correct: 'pq4_c4',
    explanation: 'Selon l’annexe du projet de budget 2027, 28,5 milliards d’euros sur les 89,1 milliards du budget de l’Éducation nationale financent les pensions des fonctionnaires, cotisations employeur et salariales confondues. En moyenne, 13 % des crédits des ministères vont aux retraites, et jusqu’à 30 % au ministère de l’Intérieur. Ces montants étaient publics mais peu lisibles. Le Conseil d’analyse économique estime de son côté que la convention comptable actuelle surévalue ce coût.',
    source: 'Projet de loi de finances pour 2027, annexe sur les pensions par ministère (direction du budget, octobre 2026) ; Conseil d’analyse économique, focus « Retraite des fonctionnaires », septembre 2025.'
  },
  {
    key: 'pq5',
    category: 'Question 5 · Les taxes sur la consommation et l’énergie',
    text: 'Aujourd’hui, quelle part du prix d’un litre de gazole correspond à des taxes ?',
    options: [
      { key: 'pq5_c1', label: '14 %' },
      { key: 'pq5_c2', label: '24 %' },
      { key: 'pq5_c3', label: '44 %' },
      { key: 'pq5_c4', label: '74 %' }
    ],
    correct: 'pq5_c3',
    explanation: 'Fin août 2026, sur un litre de gazole à 2,23 euros, les taxes représentaient 0,98 euro, soit 43,9 % : 27,2 % pour l’accise (ex-TICPE) et 16,7 % pour la TVA. Le chiffre de « 60 % de taxes », encore souvent repris, date d’un gazole autour de 1,40 euro : l’accise étant un montant fixe par litre, sa part baisse quand le prix du pétrole monte.',
    source: 'Bulletin pétrolier hebdomadaire de la Commission européenne, semaine du 24 août 2026, repris par Connaissance des énergies ; tarifs d’accise 2026 (0,6075 euro par litre de gazole).'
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
