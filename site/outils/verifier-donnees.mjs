#!/usr/bin/env node
/*
 * Vérifie les données du site sans rien construire ni publier.
 *
 *   cd site && npm run verifier
 *   CLASSEUR_XLSX='https://docs.google.com/…/export?format=xlsx' npm run verifier
 *
 * Lit le Google Sheet (variable CLASSEUR_XLSX ou donnees/source.json), sinon les CSV
 * initiaux, puis affiche ce qui sera publié et les avertissements.
 * Code de sortie 1 si le classeur est illisible (le site ne se construirait pas).
 */
import { lireTables, construire } from '../lib/donnees.mjs';

try {
  const d = construire(await lireTables());
  console.log(`Source : ${d.source}\n`);
  console.log(`Rencontres publiées : ${d.rencontres.length} (${d.passees.length} passées, ${d.a_venir.length} à venir)`);
  for (const r of d.rencontres) {
    console.log(`  ${r.date}  ${r.ville.padEnd(12)} ${r.titre}${r.propositions.length ? `  · ${r.propositions.length} propositions` : ''}${r.chiffres.length ? `, ${r.chiffres.length} chiffres` : ''}`);
  }
  console.log(`\nPropositions publiées : ${d.propositions.length} (dont ${d.a_la_une.length} à la une)`);
  console.log(`Chiffres globaux : ${d.chiffres.global.map(c => c.valeur + ' ' + c.libelle).join(' · ') || 'aucun'}`);
  console.log(`Organisations : ${d.organisations.length} · Équipe : ${d.equipe.length} · Partenaires : ${d.partenaires.length}`);
  if (d.avertissements.length) {
    console.log(`\n⚠ ${d.avertissements.length} avertissement(s) :`);
    d.avertissements.forEach(a => console.log('  - ' + a));
  } else console.log('\n✓ Aucun avertissement.');
} catch (e) {
  console.error('✗ ' + e.message);
  process.exit(1);
}
