/// <reference path="../pb_data/types.d.ts" />
//
// GET /api/projection-dots — de quoi dessiner « un point par participant » sur
// la projection (app/shared/dots.js). Public, comme la projection elle-même.
//
// Le mode suit le stage de la session ; la page ne choisit que le mode
// « results » (un énoncé du vote), et seulement quand la régie a basculé la
// projection sur le vote — même garde que la vue `vote_results` (spec §4).
//
// Anonymat (spec §1.4) :
//   - jamais d'identifiant de participant : chaque point porte une clé
//     opaque, hachée avec un sel tiré au démarrage du serveur ET le mode
//     (et l'énoncé, en « results »). Une même personne a donc une clé
//     différente d'un écran à l'autre : on ne peut pas suivre un point de sa
//     tablée (Pol' quiz, propositions) jusqu'à son vote ;
//   - la tablée n'est donnée que dans les modes où l'écran groupe par tablée,
//     jamais avec un vote ;
//   - pendant une question du Pol' quiz, on dit seulement si une tablée a
//     répondu, pas quoi : la réponse n'est donnée qu'à la révélation.
//
// Réponse : { mode, stage, islands, dots: [...], ... } — détail par mode
// dans le code ci-dessous.

routerAdd('GET', '/api/projection-dots', (e) => {
  const PAUSE_SECONDS = 30;   // « a arrêté d'écrire » : rien depuis 30 s

  let salt = $app.store().get('projectionDotsSalt');
  if (!salt) {
    salt = $security.randomString(24);
    $app.store().set('projectionDotsSalt', salt);
  }
  const key = (id, scope) => $security.sha256(salt + ':' + scope + ':' + id).substring(0, 12);

  const rows = (sql, shape, params) => {
    const out = arrayOf(new DynamicModel(shape));
    const q = $app.db().newQuery(sql);
    if (params) q.bind(params);
    q.all(out);
    return out;
  };

  let session;
  try {
    session = $app.findFirstRecordByFilter('session', 'key = "main"');
  } catch (err) {
    return e.json(200, { mode: 'none', dots: [] });
  }
  const stage = session.getString('stage');
  const islands = session.getInt('islands_count');

  const people = rows(
    'SELECT id, island FROM participants ORDER BY created, id',
    { id: '', island: 0 });

  const want = e.request.url.query().get('want');
  const statement = e.request.url.query().get('statement');

  // --- Résultats : un point par votant de CET énoncé, rangé par réponse ----
  if (want === 'results') {
    if (session.getString('projection_view') !== 'vote' || !statement) {
      return e.json(200, { mode: 'results', stage, dots: [] });
    }
    const votes = rows(
      'SELECT participant, value FROM votes WHERE statement = {:st}',
      { participant: '', value: '' }, { st: statement });
    return e.json(200, {
      mode: 'results', stage, statement,
      total: people.length,
      dots: votes.map((v) => ({ k: key(v.participant, 'r:' + statement), v: v.value }))
    });
  }

  // --- Accueil, clôture… : tout le monde, dans l'ordre d'arrivée ----------
  if (stage === 'mission') {
    const counts = {};
    rows('SELECT participant, COUNT(*) AS n FROM entry_answers GROUP BY participant',
      { participant: '', n: 0 }).forEach((r) => { counts[r.participant] = r.n; });
    return e.json(200, {
      mode: 'entry', stage, islands,
      dots: people.map((p) => ({ k: key(p.id, 'entry'), n: counts[p.id] || 0 }))
    });
  }

  if (stage === 'vote') {
    const counts = {};
    rows('SELECT participant, COUNT(*) AS n FROM votes GROUP BY participant',
      { participant: '', n: 0 }).forEach((r) => { counts[r.participant] = r.n; });
    const active = rows('SELECT COUNT(*) AS n FROM statements WHERE active = TRUE', { n: 0 });
    return e.json(200, {
      mode: 'vote', stage, islands,
      statements: active.length ? active[0].n : 0,
      dots: people.map((p) => ({ k: key(p.id, 'vote'), n: counts[p.id] || 0 }))
    });
  }

  const seated = people.filter((p) => p.island > 0);

  if (stage === 'polquiz') {
    const phase = session.getString('polquiz_phase');
    const q = session.getString('polquiz_question');
    const reveal = phase === 'reveal';
    const tables = {};
    rows('SELECT island, answers FROM polquiz_answers', { island: 0, answers: '' })
      .forEach((r) => {
        let a = {};
        try { a = JSON.parse(r.answers || '{}') || {}; } catch (err) { a = {}; }
        const choice = q && a[q];
        if (choice) tables[r.island] = reveal ? choice : true;
      });
    return e.json(200, {
      mode: 'polquiz', stage, islands, phase, question: q, tables,
      dots: seated.map((p) => ({ k: key(p.id, 'polquiz'), t: p.island }))
    });
  }

  if (stage === 'propositions') {
    const now = Date.now();
    const tables = {};
    rows('SELECT island, problem, description, status, updated FROM propositions ORDER BY created',
      { island: 0, problem: '', description: '', status: '', updated: '' })
      .forEach((r) => {
        const t = tables[r.island] || (tables[r.island] = { n: 0, constat: false, ago: null, validated: 0 });
        const hasText = !!(r.description || '').trim();
        if (hasText) t.n++;
        if ((r.problem || '').trim()) t.constat = true;
        if (r.status === 'validated') t.validated++;
        if (hasText || (r.problem || '').trim()) {
          const ts = Date.parse(String(r.updated).replace(' ', 'T'));
          const ago = isNaN(ts) ? null : Math.max(0, Math.round((now - ts) / 1000));
          if (ago !== null && (t.ago === null || ago < t.ago)) t.ago = ago;
        }
      });
    return e.json(200, {
      mode: 'props', stage, islands, pause: PAUSE_SECONDS, tables,
      dots: seated.map((p) => ({ k: key(p.id, 'props'), t: p.island }))
    });
  }

  if (stage === 'consigne' || stage === 'ilots') {
    return e.json(200, {
      mode: 'tables', stage, islands,
      dots: seated.map((p) => ({ k: key(p.id, 'tables'), t: p.island }))
    });
  }

  return e.json(200, {
    mode: 'arrive', stage, islands,
    dots: people.map((p) => ({ k: key(p.id, 'arrive') }))
  });
});
