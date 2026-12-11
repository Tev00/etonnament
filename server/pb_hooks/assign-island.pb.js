/// <reference path="../pb_data/types.d.ts" />
//
// POST /api/assign-island   (auth : participant)
//
// Affecte un îlot au participant authentifié et renvoie { island: N }.
//
// Affectation PROGRESSIVE : chacun est placé à la seconde où il finit la
// mission d'entrée, sans connaître les arrivées à venir. Le choix cherche la
// tablée où la personne diffère le plus, en moyenne, des gens déjà là (écart
// d'opinion sur les cinq propositions de la Partie 1), tout en gardant les
// tablées à peu près au même effectif — voir `chooseIsland` plus bas.
//
// Pourquoi côté serveur : deux personnes qui terminent la mission à la même
// seconde liraient, côté client, la même composition d'îlots et se verraient
// attribuer le même numéro. Ici tout se passe dans une transaction, et les
// compositions sont relues À L'INTÉRIEUR de celle-ci (spec §5).
//
// Écrit `island` via le DAO, qui contourne les règles d'API : la règle
// d'update de `participants` doit rester fermée au participant, sans quoi
// chacun choisit son îlot.
//
// ⚠️ Vérifié le 8 septembre : elle ne l'était PAS. Un participant pouvait
// s'attribuer l'îlot de son choix d'un appel, ce qui vide l'algorithme
// ci-dessous de son sens. La règle attendue est :
//
//     update : @request.auth.collectionName = "facilitators"
//
// Ce hook écrit donc aussi `entry_done`, qui était jusque-là écrit par le
// client — c'était la seule raison de laisser la règle ouverte.

routerAdd('POST', '/api/assign-island', function (e) {
  var participant = e.auth;
  if (!participant) {
    return e.json(401, { message: 'authentification requise' });
  }

  var island = require(`${__hooks}/lib/island.js`);

  var result = null;

  $app.runInTransaction(function (txApp) {
    // Relire le participant dans la transaction : entre sa requête et ici,
    // la régie a pu le déplacer à la main.
    var me = txApp.findRecordById('participants', participant.id);

    // Idempotent : réappuyer sur le bouton ne rebat pas les cartes.
    var already = me.getInt('island');
    if (already > 0) {
      // …mais on confirme la fin de mission : un participant peut avoir été
      // placé à la main par la régie avant d'avoir fini de répondre.
      if (!me.getBool('entry_done')) {
        me.set('entry_done', true);
        txApp.save(me);
      }
      result = { island: already, assigned: false };
      return;
    }

    var session = txApp.findFirstRecordByFilter('session', 'key = "main"');
    var islandsCount = session.getInt('islands_count');
    if (islandsCount < 1) {
      throw new BadRequestError('islands_count vaut ' + islandsCount + ' : aucun îlot ouvert.');
    }

    // Réponses et compositions sont relues ici, dans la transaction (voir
    // lib/island.js : `pickIsland`).
    var chosen = island.pickIsland(txApp, me, islandsCount);

    me.set('island', chosen);
    // `entry_done` alimente la vue participant_count, donc le « 34 sur 58 »
    // projeté. Écrit ici, côté serveur, il ne dépend plus d'une règle d'API
    // ouverte au participant.
    me.set('entry_done', true);
    txApp.save(me);

    result = { island: chosen, assigned: true };
  });

  return e.json(200, result);
}, $apis.requireAuth('participants'));
