// Placement des participants dans les tablées — partagé par
//   POST /api/assign-island  (fin de la mission d'entrée)
//   POST /api/join-table     (arrivée tardive, sans mission)
//
// Chargé avec `require(`${__hooks}/lib/island.js`)` DANS le handler : les
// fonctions de ce module gardent leurs constantes, alors qu'un `var` posé en
// tête d'un fichier `.pb.js` n'est pas fiablement visible depuis un callback
// de route (VMs pré-chargées de PocketBase). Le dossier `lib/` n'est pas
// exécuté tout seul : PocketBase ne charge que les `*.pb.js` de premier niveau.

// Les clés ci-dessous nourrissent la dimension « diversité » du score : ce
// sont les questions d'opinion à échelle d'accord en cinq degrés
// (`p1_1_c1` … `p1_1_c5`, de « pas du tout d'accord » à « tout à fait
// d'accord ») de `shared/questions.js`. Si ce fichier change de contenu,
// modifier UNIQUEMENT cette liste. Une question dont les clés ne se
// terminent pas par `_c<rang>` est ignorée sans erreur.
var DIVERSITY_QUESTIONS = ['p1_1', 'p1_2', 'p1_3', 'p1_4', 'p1_5'];
var SCALE_STEPS = 4;      // écart maximal entre deux rangs (c1 ↔ c5)

// Réglages de l'algorithme (voir `chooseIsland`).
var SIZE_SLACK = 1;       // une tablée peut avoir jusqu'à min + 1 membres avant ce placement
var SIZE_WEIGHT = 0.3;    // pénalité par membre d'avance sur la tablée la moins remplie
var EMPTY_PRIOR = 0.5;    // « distance » supposée à une tablée encore vide


// BEGIN chooseIsland (extrait tel quel par le script de simulation)
// Rang 1..5 d'une réponse (`p1_3_c4` → 4), ou 0 si illisible.
function rankOf(choice) {
  var m = /_c(\d+)$/.exec(String(choice || ''));
  return m ? parseInt(m[1], 10) : 0;
}

// Écart d'opinion entre deux personnes, de 0 (mêmes réponses partout) à 1
// (opposées partout), moyenné sur les questions auxquelles les DEUX ont
// répondu. null si elles n'ont aucune question en commun.
function distance(a, b) {
  var sum = 0, n = 0;
  for (var q = 0; q < DIVERSITY_QUESTIONS.length; q++) {
    var ra = rankOf(a[DIVERSITY_QUESTIONS[q]]);
    var rb = rankOf(b[DIVERSITY_QUESTIONS[q]]);
    if (!ra || !rb) continue;
    sum += Math.abs(ra - rb) / SCALE_STEPS;
    n++;
  }
  return n ? sum / n : null;
}

// Choix de la tablée pour UNE personne qui vient de finir, vu les tablées
// telles qu'elles sont à cet instant (l'affectation est progressive : on ne
// connaît jamais les arrivées à venir).
//
//   mine     : { question: choix } de la personne à placer
//   members  : [{ island, answers }] des personnes déjà placées
//   count    : nombre de tablées ouvertes (1..count)
//   rnd      : () => [0,1[, injecté pour pouvoir tester
//
// Pour chaque tablée candidate, la diversité est l'écart d'opinion MOYEN
// entre la personne et chaque membre présent : la placer là où elle diffère
// le plus de ceux qui y sont, c'est maximiser la somme des écarts deux à
// deux dans chaque tablée (méthode gloutonne, optimale pas à pas). Une
// tablée vide vaut `EMPTY_PRIOR`, neutre.
//
// L'équilibrage reste une contrainte : seules sont candidates les tablées
// à au plus `SIZE_SLACK` membres de plus que la moins remplie, et chaque
// membre d'avance coûte `SIZE_WEIGHT`. Sans cette marge, la dernière
// personne de chaque « tour » n'aurait qu'un choix, donc aucune diversité.
function chooseIsland(mine, members, count, rnd) {
  var size = {}, sum = {}, n = {}, k;
  for (k = 1; k <= count; k++) { size[k] = 0; sum[k] = 0; n[k] = 0; }

  for (var m = 0; m < members.length; m++) {
    var isl = members[m].island;
    if (isl < 1 || isl > count) continue;          // tablée fermée depuis
    size[isl]++;
    var d = distance(mine, members[m].answers);
    if (d !== null) { sum[isl] += d; n[isl]++; }
  }

  var minSize = Infinity;
  for (k = 1; k <= count; k++) minSize = Math.min(minSize, size[k]);

  var best = [], bestScore = -Infinity;
  for (k = 1; k <= count; k++) {
    if (size[k] - minSize > SIZE_SLACK) continue;
    var diversity = n[k] ? sum[k] / n[k] : EMPTY_PRIOR;
    var score = diversity - SIZE_WEIGHT * (size[k] - minSize);
    if (score > bestScore + 1e-9) { bestScore = score; best = [k]; }
    else if (Math.abs(score - bestScore) <= 1e-9) { best.push(k); }
  }

  // Égalité : le moins rempli, puis au hasard.
  var least = Math.min.apply(null, best.map(function (x) { return size[x]; }));
  var pool = best.filter(function (x) { return size[x] === least; });
  return pool[Math.floor(rnd() * pool.length)];
}
// END chooseIsland

// Tablée d'une personne qui arrive sans passer par le calcul d'affinité : lit,
// DANS la transaction `txApp` fournie par l'appelant, les réponses de tout le
// monde et la composition des tablées, puis délègue à `chooseIsland`.
// `me` est l'enregistrement participant ; ses réponses peuvent être vides
// (arrivée tardive) : toutes les tablées valent alors `EMPTY_PRIOR` et seul
// l'équilibrage décide.
function pickIsland(txApp, me, islandsCount) {
  // limit explicite et pas 0 : txApp.findRecordsByFilter(..., 0, 0) À
  // L'INTÉRIEUR d'une transaction peut renvoyer le même enregistrement
  // plusieurs fois (trouvé le 10 sept) ; on dédoublonne donc par id.
  var filter = DIVERSITY_QUESTIONS.map(function (q) { return 'question = "' + q + '"'; }).join(' || ');
  var rawAnswers = txApp.findRecordsByFilter('entry_answers', filter, '', 5000, 0);

  var byParticipant = {};       // id -> { question: choix }
  var seenAnswers = {};
  for (var i = 0; i < rawAnswers.length; i++) {
    var a = rawAnswers[i];
    if (seenAnswers[a.id]) continue;
    seenAnswers[a.id] = true;
    var pid = a.getString('participant');
    if (!byParticipant[pid]) byParticipant[pid] = {};
    byParticipant[pid][a.getString('question')] = a.getString('choice');
  }

  var rawMembers = txApp.findRecordsByFilter('participants', 'island > 0', '', 1000, 0);
  var seenMembers = {};
  var members = [];
  rawMembers.forEach(function (r) {
    if (seenMembers[r.id]) return;
    seenMembers[r.id] = true;
    members.push({ island: r.getInt('island'), answers: byParticipant[r.id] || {} });
  });

  return chooseIsland(byParticipant[me.id] || {}, members, islandsCount, Math.random);
}

module.exports = {
  pickIsland: pickIsland,
  chooseIsland: chooseIsland,
  distance: distance,
  DIVERSITY_QUESTIONS: DIVERSITY_QUESTIONS
};
