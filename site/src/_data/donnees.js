// Données du site : Google Sheet (ou CSV initiaux) → objets prêts pour les gabarits. Voir lib/donnees.mjs.
import { lireTables, construire } from '../../lib/donnees.mjs';

export default async function () {
  const d = construire(await lireTables());
  console.log(`[données] source : ${d.source} · ${d.rencontres.length} rencontres, ${d.propositions.length} propositions publiées`);
  d.avertissements.forEach(a => console.warn('[données] ⚠ ' + a));
  return d;
}
