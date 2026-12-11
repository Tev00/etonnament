/// <reference path="../pb_data/types.d.ts" />
// Ajoute `statements.constat` : le constat de la tablée, copié par la régie à
// la validation et affiché au-dessus de l'énoncé pendant le vote. Comme
// `text`, il ne porte aucun numéro de tablée (frontière d'anonymat, spec §1.4).
migrate((app) => {
  const col = app.findCollectionByNameOrId('statements');
  if (col.fields.getByName('constat')) return;     // idempotent
  col.fields.add(new TextField({ name: 'constat', max: 2000 }));
  app.save(col);
}, (app) => {
  const col = app.findCollectionByNameOrId('statements');
  col.fields.removeByName('constat');
  app.save(col);
});
