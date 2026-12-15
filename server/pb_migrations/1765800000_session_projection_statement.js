/// <reference path="../pb_data/types.d.ts" />
// Ajoute `session.projection_statement` : l'id de l'énoncé projeté pendant
// les résultats. Le vote reste ouvert à ce moment-là (depuis le 15 déc.) et le
// classement bouge à chaque vote : épingler l'énoncé par son rang
// (`projection_page`) le ferait changer sous les yeux de la salle. Un id
// d'énoncé ne dit rien de la tablée (spec §1.4).
migrate((app) => {
  const col = app.findCollectionByNameOrId('session');
  if (col.fields.getByName('projection_statement')) return;     // idempotent
  col.fields.add(new TextField({ name: 'projection_statement', max: 50 }));
  app.save(col);
}, (app) => {
  const col = app.findCollectionByNameOrId('session');
  col.fields.removeByName('projection_statement');
  app.save(col);
});
