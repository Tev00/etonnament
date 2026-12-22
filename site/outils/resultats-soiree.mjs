#!/usr/bin/env node
/*
 * Résultats d'une soirée → lignes à coller dans le Google Sheet du site.
 *
 *   node outils/resultats-soiree.mjs <export.json> <rencontre-id> <AAAA-MM-JJ> [questions.js]
 *
 * <export.json>  : export de la base de l'app (voir outils/exporter-soiree.sh) :
 *                  { participants, entry, feedback, statements, votes, propositions }
 * <rencontre-id> : l'identifiant de la soirée dans l'onglet Rencontres (ex. 2026-12-15-lille)
 * <AAAA-MM-JJ>   : le jour de la soirée — seules les personnes arrivées ce jour-là comptent
 * [questions.js] : la version de app/shared/questions.js en service ce soir-là
 *                  (pour les sous-thèmes) ; par défaut, celle du dépôt
 *
 * Écrit deux fichiers à côté de l'export : <rencontre-id>-propositions.csv et
 * <rencontre-id>-chiffres.csv, avec les mêmes colonnes que les onglets du Sheet.
 * « publie » vaut « non » partout : rien ne sort sur le site avant votre relecture.
 * Ce script ne lit que des fichiers et n'écrit rien en ligne.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const [exportFile, rencontre, day, qfile] = process.argv.slice(2);
if (!exportFile || !rencontre || !/^\d{4}-\d{2}-\d{2}$/.test(day || '')) {
  console.error('Usage : node outils/resultats-soiree.mjs <export.json> <rencontre-id> <AAAA-MM-JJ> [questions.js]');
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const W = {};
vm.runInNewContext(fs.readFileSync(qfile || path.join(here, '../../app/shared/questions.js'), 'utf8'), { window: W });
const theme = n => (n && W.islandTheme ? W.islandTheme(n) : '') || '';

const D = JSON.parse(fs.readFileSync(exportFile, 'utf8'));
const people = new Set(D.participants.filter(p => String(p.created).startsWith(day)).map(p => p.id));
const votes = D.votes.filter(v => people.has(v.participant));
const entry = D.entry.filter(a => people.has(a.participant));
const feedback = D.feedback.filter(f => people.has(f.participant));
const props = D.propositions || [];

/* ---- Propositions ------------------------------------------------------ */
const COLS = ['disagree_strong', 'disagree', 'neutral', 'agree', 'agree_strong', 'skip'];
const statements = D.statements.filter(s => votes.some(v => v.statement === s.id));
const propRows = statements.map((s, i) => {
  const p = props.find(x => x.statement === s.id) || {};
  const c = COLS.map(k => votes.filter(v => v.statement === s.id && v.value === k).length);
  return {
    id: rencontre + '-p' + (i + 1), publie: 'non', rencontre, ordre: '', a_la_une: '',
    sous_theme: theme(p.island), texte: s.text.replace(/\s+/g, ' ').trim(),
    pas_du_tout: c[0], plutot_pas: c[1], motus: c[2], plutot: c[3], tout_a_fait: c[4], passer: c[5],
    texte_original: s.text.trim(), note: ''
  };
});

/* ---- Chiffres ------------------------------------------------------------ */
const active = new Set([...entry, ...votes, ...feedback].map(x => x.participant));
const fb = Object.fromEntries(feedback.map(f => [f.participant, typeof f.answers === 'string' ? JSON.parse(f.answers || '{}') : (f.answers || {})]));
const intro = {};
entry.forEach(a => { (intro[a.participant] = intro[a.participant] || {})[a.question] = a.choice; });
const num = v => (v === '' || v == null || isNaN(+v) ? null : +v);
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const pairs = Object.keys(fb).map(id => [num((intro[id] || {}).p2_a), num(fb[id].f1)]).filter(([a, b]) => a != null && b != null);
const f4 = Object.values(fb).map(a => a.f4).filter(Boolean);
const f5 = Object.values(fb).map(a => num(a.f5)).filter(x => x != null);
const expressed = votes.filter(v => v.value !== 'skip').length;
const chiffres = [
  { libelle: 'participantes et participants', valeur: active.size, detail: 'personnes ayant répondu au questionnaire d’arrivée ou voté' },
  { libelle: 'propositions soumises au vote', valeur: statements.length, detail: '' },
  { libelle: 'votes exprimés', valeur: expressed, detail: '« Passer » non compté' }
];
if (pairs.length >= 5) {
  const before = avg(pairs.map(p => p[0])), after = avg(pairs.map(p => p[1]));
  chiffres.push({ libelle: 'points de chaleur envers l’autre camp', valeur: (after - before >= 0 ? '+' : '') + Math.round(after - before),
    detail: `thermomètre 0-100 : ${Math.round(before)} à l’arrivée, ${Math.round(after)} en fin de soirée (${pairs.length} personnes ayant répondu aux deux)` });
}
if (f4.length >= 5) {
  const yes = f4.filter(v => /_c1$/.test(v)).length;
  chiffres.push({ libelle: 'ont soutenu une proposition qu’ils auraient rejetée en arrivant', valeur: Math.round(yes / f4.length * 100) + ' %', detail: `${yes} sur ${f4.length} réponses au questionnaire de fin` });
}
if (f5.length >= 5) chiffres.push({ libelle: 'recommanderaient la soirée à un proche', valeur: avg(f5).toFixed(1).replace('.', ',') + ' / 10', detail: `moyenne de ${f5.length} réponses` });
const chiffreRows = chiffres.map((c, i) => ({ publie: 'non', rencontre, ordre: i + 1, valeur: c.valeur, libelle: c.libelle, detail: c.detail }));

/* ---- Écriture -------------------------------------------------------------- */
const esc = v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const csv = rows => rows.length ? [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(esc).join(','))].join('\n') + '\n' : '';
const dir = path.dirname(exportFile);
fs.writeFileSync(path.join(dir, rencontre + '-propositions.csv'), csv(propRows));
fs.writeFileSync(path.join(dir, rencontre + '-chiffres.csv'), csv(chiffreRows));
console.log(`${rencontre} : ${active.size} personnes, ${statements.length} propositions, ${expressed} votes, ${pairs.length} paires avant/après`);
chiffres.forEach(c => console.log('  ', c.valeur, c.libelle, c.detail ? '— ' + c.detail : ''));
console.log('→', path.join(dir, rencontre + '-propositions.csv'));
console.log('→', path.join(dir, rencontre + '-chiffres.csv'));
