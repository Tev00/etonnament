#!/usr/bin/env node
/*
 * Mesures d'impact, toutes soirées confondues → contenu/accueil.md et contenu/resultats.md.
 *
 *   npm run impact                       (lit ../backups/*-AAAA-MM-JJ-export.json)
 *   node outils/impact.mjs a.json b.json …
 *
 * Chaque export vient de outils/exporter-soiree.sh. Le jour de la soirée est lu
 * dans le nom du fichier : seules les personnes arrivées ce jour-là comptent
 * (les essais de la veille sont écartés).
 *
 * Avant / après = même question au questionnaire d'arrivée et à celui de fin,
 * en ne gardant que les personnes qui ont répondu aux deux :
 *   thermomètre          p2_a → f1   (0-100, sentiment envers l'autre camp)
 *   thermomètre inversé  p2_b → f2   (0-100, ce que l'autre camp pense de nous, selon soi)
 *   espoir de coopération p2_c → f3  (part de « plutôt » ou « tout à fait d'accord »)
 * Fin de soirée seulement :
 *   f4  « j'ai soutenu une proposition que j'aurais rejetée en arrivant »
 *   f5  recommandation 0-10 → moyenne et NPS (% de 9-10 moins % de 0-6)
 *
 * Affiche le détail par soirée, puis les blocs à recopier. Ne lit que des fichiers.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ici = path.dirname(fileURLToPath(import.meta.url));
let fichiers = process.argv.slice(2);
if (!fichiers.length) {
  const dossier = path.join(ici, '..', '..', 'backups');
  fichiers = fs.readdirSync(dossier).filter(f => /-\d{4}-\d{2}-\d{2}-export\.json$/.test(f)).sort((a, b) => a.match(/(\d{4}-\d{2}-\d{2})-export/)[1].localeCompare(b.match(/(\d{4}-\d{2}-\d{2})-export/)[1])).map(f => path.join(dossier, f));
}
if (!fichiers.length) { console.error('Aucun export trouvé.'); process.exit(1); }

const nb = v => { const n = parseFloat(v); return v !== '' && v != null && Number.isFinite(n) ? n : null; };
const accord = v => { const m = /_c(\d)$/.exec(v || ''); return m ? (+m[1] >= 4 ? 1 : 0) : null; };
const moy = l => l.reduce((s, x) => s + x, 0) / l.length;
const et = l => { const m = moy(l); return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / l.length); };
const fr = (x, d = 1) => x.toFixed(d).replace('.', ',');

const T = { thermo: [], inverse: [], coop: [], f4: [], f5: [], soirees: [] };
for (const f of fichiers) {
  const jour = (/(\d{4}-\d{2}-\d{2})-export\.json$/.exec(f) || [])[1];
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  const presents = new Set((d.participants || []).filter(p => !jour || String(p.created).startsWith(jour)).map(p => p.id));
  const entree = {};
  for (const e of d.entry || []) if (presents.has(e.participant)) (entree[e.participant] ||= {})[e.question] = e.value ?? e.choice;
  const fin = {};
  for (const r of d.feedback || []) {
    if (!presents.has(r.participant)) continue;
    let a = r.answers; try { if (typeof a === 'string') a = JSON.parse(a); } catch { a = {}; }
    fin[r.participant] = a || {};
  }
  const paires = (q1, q2, conv) => Object.entries(fin).map(([id, a]) => [conv((entree[id] || {})[q1]), conv(a[q2])]).filter(([x, y]) => x != null && y != null);
  const s = {
    thermo: paires('p2_a', 'f1', nb), inverse: paires('p2_b', 'f2', nb), coop: paires('p2_c', 'f3', accord),
    f4: Object.values(fin).map(a => a.f4).filter(Boolean).map(v => (/_c1$/.test(v) ? 1 : 0)),
    f5: Object.values(fin).map(a => nb(a.f5)).filter(x => x != null && x >= 0 && x <= 10)
  };
  const nom = path.basename(f).replace(/^\d{8}-/, '').replace(/-export\.json$/, '');
  console.log(`${nom.padEnd(22)} fin de soirée ${String(Object.keys(fin).length).padStart(3)} · paires thermo ${s.thermo.length}, inversé ${s.inverse.length}, coopération ${s.coop.length} · f4 ${s.f4.length} · f5 ${s.f5.length}`);
  for (const k of ['thermo', 'inverse', 'coop', 'f4', 'f5']) T[k].push(...s[k]);
  if (Object.keys(fin).length) T.soirees.push(nom.replace(/-\d{4}.*/, ''));
}

const villes = T.soirees.map(v => v[0].toUpperCase() + v.slice(1)).join(', ').replace(/, ([^,]*)$/, ' et $1');
console.log('');
if (T.thermo.length < 5) { console.error('Moins de 5 personnes ont répondu au thermomètre à l’arrivée et en partant.'); process.exit(1); }
const av = T.thermo.map(p => p[0]), ap = T.thermo.map(p => p[1]);
console.log('── contenu/accueil.md, impact → thermometre :\n');
console.log(`    avant: { moyenne: ${fr(moy(av)).replace(',', '.')}, ecart_type: ${Math.round(et(av))}, reponses: ${av.length} }`);
console.log(`    apres: { moyenne: ${fr(moy(ap)).replace(',', '.')}, ecart_type: ${Math.round(et(ap))}, reponses: ${ap.length} }`);

console.log('\n── contenu/resultats.md, mesures :\n');
const out = [];
if (T.inverse.length >= 5) {
  const a = moy(T.inverse.map(p => p[0])), b = moy(T.inverse.map(p => p[1]));
  out.push({ valeur: (b >= a ? '+' : '') + Math.round(b - a), texte: 'points sur le thermomètre inversé : ce que l’on pense que l’autre camp ressent envers nous', detail: `de ${Math.round(a)} à ${Math.round(b)} sur 100 · ${T.inverse.length} personnes ayant répondu à l’arrivée et en partant` });
}
if (T.f4.length >= 5) {
  const oui = T.f4.reduce((s, x) => s + x, 0);
  out.push({ valeur: Math.round(oui / T.f4.length * 100) + ' %', texte: 'ont soutenu une proposition qu’ils auraient rejetée en arrivant', detail: `${oui} personnes sur ${T.f4.length}`, oui, sur: T.f4.length });
}
if (T.f5.length >= 5) {
  const pro = T.f5.filter(x => x >= 9).length, det = T.f5.filter(x => x <= 6).length;
  const nps = Math.round((pro - det) / T.f5.length * 100);
  out.push({ valeur: fr(moy(T.f5)) + ' / 10', texte: 'note donnée à la question « Recommanderiez-vous la soirée à un proche ? »', detail: `moyenne de ${T.f5.length} réponses` });
  out.push({ valeur: (nps >= 0 ? '+' : '') + nps, texte: 'Net Promoter Score', detail: `${Math.round(pro / T.f5.length * 100)} % donnent 9 ou 10, ${Math.round(det / T.f5.length * 100)} % donnent 6 ou moins (échelle de −100 à +100)` });
}
if (T.coop.length >= 5) {
  const a = moy(T.coop.map(p => p[0])) * 100, b = moy(T.coop.map(p => p[1])) * 100;
  out.push({ valeur: Math.round(b) + ' %', texte: 'pensent possible de travailler avec le camp adverse pour trouver des solutions', detail: `${Math.round(a)} % à l’arrivée · ${T.coop.length} personnes ayant répondu aux deux`, });
}
const q = v => /[:#'"«]|^[-+\d]/.test(String(v)) ? `"${String(v).replace(/"/g, '\\"')}"` : String(v);
for (const m of out) {
  console.log(`  - valeur: ${q(m.valeur)}\n    texte: ${q(m.texte)}\n    detail: ${q(m.detail + ' · ' + villes)}`);
  if (m.sur) console.log(`    oui: ${m.oui}\n    sur: ${m.sur}`);
}
