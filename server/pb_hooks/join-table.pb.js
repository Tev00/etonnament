/// <reference path="../pb_data/types.d.ts" />
//
// POST /api/join-table   (auth : participant)   corps : { table?: N }
//
// Arrivée à n'importe quel moment de la soirée, par QR code. Deux cas :
//
//   · AVEC `table` (QR code propre à une tablée) : le participant est placé à
//     cette tablée, quoi qu'il en soit — même s'il en avait déjà une : scanner
//     le QR code d'une autre tablée le déplace. `table` est le numéro en base
//     (1..islands_count) ; le client convertit « 3B » avec islandFromLabel.
//
//   · SANS `table` (QR code général) : si la mission d'entrée est passée
//     (stage ≠ accueil et ≠ mission), le participant est placé
//     automatiquement, tablée la moins remplie d'abord (voir lib/island.js).
//     Pendant l'accueil et la mission, rien n'est décidé ici : la personne
//     remplit la mission, et `assign-island` la place à la fin, avec
//     affinités. Réponse { island: 0, waiting: true }.
//
// Pourquoi côté serveur : la règle d'update de `participants` doit rester
// fermée au participant, sans quoi chacun choisit sa tablée (voir
// assign-island.pb.js). Ici le choix est borné — une tablée OUVERTE — et
// tracé nulle part ailleurs que dans `island`.
//
// `entry_done` n'est PAS touché : il veut dire « a fini la mission », ce que
// ni une arrivée tardive ni un placement par QR code ne prouvent. Les règles
// d'API des propositions et du Pol' quiz ne regardent que `island`.

routerAdd('POST', '/api/join-table', function (e) {
  var participant = e.auth;
  if (!participant) {
    return e.json(401, { message: 'authentification requise' });
  }

  var island = require(`${__hooks}/lib/island.js`);

  // Un corps absent ou illisible vaut « pas de tablée demandée ».
  var requested = 0;
  try {
    var body = e.requestInfo().body || {};
    requested = parseInt(String(body.table === undefined || body.table === null ? '' : body.table), 10);
  } catch (err) { requested = NaN; }
  var hasTable = !isNaN(requested) && requested !== 0;

  var result = null;

  $app.runInTransaction(function (txApp) {
    var me = txApp.findRecordById('participants', participant.id);
    var session = txApp.findFirstRecordByFilter('session', 'key = "main"');
    var islandsCount = session.getInt('islands_count');
    if (islandsCount < 1) {
      throw new BadRequestError('Aucune tablée n\'est ouverte pour le moment.');
    }

    var current = me.getInt('island');

    if (hasTable) {
      if (requested < 1 || requested > islandsCount) {
        throw new BadRequestError('Cette tablée n\'est pas ouverte.');
      }
      if (current !== requested) {
        me.set('island', requested);
        txApp.save(me);
      }
      result = { island: requested, assigned: current !== requested, previous: current };
      return;
    }

    // QR code général : déjà placé, rien à faire (idempotent).
    if (current > 0) {
      result = { island: current, assigned: false };
      return;
    }

    var stage = session.getString('stage');
    if (stage === 'accueil' || stage === 'mission') {
      result = { island: 0, assigned: false, waiting: true };
      return;
    }

    var chosen = island.pickIsland(txApp, me, islandsCount);
    me.set('island', chosen);
    txApp.save(me);
    result = { island: chosen, assigned: true, previous: 0 };
  });

  return e.json(200, result);
}, $apis.requireAuth('participants'));
