/*
 * Lecture et mise en forme des données du site (Google Sheet ou CSV initiaux).
 * Utilisé par src/_data/donnees.js (construction du site) et outils/verifier-donnees.mjs.
 *
 * Règle d'or : une ligne n'apparaît sur le site que si sa colonne « publie » vaut « oui ».
 * Si le classeur est injoignable ou mal formé, on s'arrête avec une erreur : Netlify
 * garde alors la version précédente du site en ligne, plutôt que d'en publier une vide.
 */
import fs from 'node:fs';
import path from 'node:path';
import readXlsx from 'read-excel-file/node';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

/* Onglets attendus et colonnes obligatoires (les autres sont facultatives). */
export const ONGLETS = {
  rencontres: { nom: 'Rencontres', requis: ['publie', 'date', 'ville'] },
  propositions: { nom: 'Propositions', requis: ['publie', 'rencontre', 'texte', 'pas_du_tout', 'plutot_pas', 'motus', 'plutot', 'tout_a_fait'] },
  chiffres: { nom: 'Chiffres', requis: ['publie', 'valeur', 'libelle'] },
  organisations: { nom: 'Organisations', requis: ['publie', 'nom'] },
  equipe: { nom: 'Equipe', requis: ['publie', 'nom'] },
  partenaires: { nom: 'Partenaires', requis: ['publie', 'nom', 'logo'] }
};

const norm = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const slug = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function cell(v) {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/* Tableau de lignes → objets. La ligne d'en-tête est la première qui contient « publie »
 * (on tolère des lignes de titre au-dessus). Les lignes entièrement vides sont ignorées. */
function toObjects(rows, onglet) {
  const hi = rows.findIndex(r => r.map(norm).includes('publie'));
  if (hi < 0) throw new Error(`Onglet « ${onglet.nom} » : pas de ligne d'en-tête avec une colonne « publie ».`);
  const head = rows[hi].map(norm);
  const missing = onglet.requis.filter(c => !head.includes(c));
  if (missing.length) throw new Error(`Onglet « ${onglet.nom} » : colonne(s) manquante(s) : ${missing.join(', ')}.`);
  return rows.slice(hi + 1)
    .map((r, i) => { const o = { _ligne: hi + i + 2 }; head.forEach((h, j) => { if (h) o[h] = cell(r[j]); }); return o; })
    .filter(o => Object.entries(o).some(([k, v]) => k !== '_ligne' && v !== ''));
}

function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

/* Lit toutes les tables : depuis le classeur en ligne si donnees/source.json en donne un,
 * sinon depuis donnees/initiales/*.csv. */
export async function lireTables() {
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'donnees/source.json'), 'utf8'));
  const url = (process.env.CLASSEUR_XLSX || source.classeur_xlsx || '').trim();
  const tables = {};
  if (url) {
    const res = await fetch(url, { redirect: 'follow' });
    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok) throw new Error(`Google Sheet injoignable (HTTP ${res.status}). Le site n'est pas reconstruit.`);
    if (buf.subarray(0, 2).toString() !== 'PK') throw new Error('Le lien du Google Sheet ne renvoie pas un fichier .xlsx : le classeur est-il partagé « Toute personne disposant du lien » ? Le site n\'est pas reconstruit.');
    const sheets = await readXlsx(buf);
    const byName = Object.fromEntries(sheets.map(s => [norm(s.sheet), s.data]));
    for (const [k, o] of Object.entries(ONGLETS)) {
      const data = byName[norm(o.nom)];
      if (!data) throw new Error(`Onglet « ${o.nom} » introuvable dans le Google Sheet.`);
      tables[k] = toObjects(data, o);
    }
    tables._source = 'Google Sheet';
  } else {
    for (const [k, o] of Object.entries(ONGLETS)) {
      const f = path.join(ROOT, 'donnees/initiales', k + '.csv');
      tables[k] = fs.existsSync(f) ? toObjects(parseCSV(fs.readFileSync(f, 'utf8')), o) : [];
    }
    tables._source = 'donnees/initiales (CSV)';
  }
  return tables;
}

/* ---- Mise en forme ------------------------------------------------------- */
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const oui = v => /^(oui|o|yes|y|x|1|true|vrai)$/i.test(String(v || '').trim());
const nombre = v => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return isNaN(n) ? 0 : n; };
function isoDate(v) {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
export function dateFr(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (d === 1 ? '1er' : d) + ' ' + MOIS[m - 1] + ' ' + y;
}
/* Chemin d'image : « assets/… » devient « /assets/… » ; une adresse http(s) est gardée telle quelle. */
const media = v => { v = String(v || '').trim(); if (!v) return ''; if (/^https?:\/\//i.test(v) || v.startsWith('/')) return v; return '/' + v.replace(/^\.?\//, ''); };
const lien = v => { v = String(v || '').trim(); return /^(https?:\/\/|\/|mailto:)/i.test(v) ? v : ''; };
const parOrdre = (a, b) => (nombre(a.ordre) || 1e9) - (nombre(b.ordre) || 1e9) || a._ligne - b._ligne;
/* Aujourd'hui à Paris, au format AAAA-MM-JJ (une soirée est « passée » le lendemain). */
const aujourdhui = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export function construire(tables) {
  const avert = [];
  const today = aujourdhui();
  let mediaManifest = {};
  try { mediaManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/events/events-media.json'), 'utf8')); } catch (e) { /* pas encore de photos */ }

  /* Rencontres */
  const toutes = tables.rencontres.map(r => {
    const discussion = /discussion/i.test(String(r.statut || ''));
    const mois = /^(\d{4})-(\d{1,2})$/.exec(String(r.date || '').trim());   // « 2027-04 » : le mois seulement
    const date = mois ? `${mois[1]}-${mois[2].padStart(2, '0')}-15` : isoDate(r.date);
    if (!date && !(discussion && !String(r.date || '').trim())) avert.push(`Rencontres, ligne ${r._ligne} : date illisible « ${r.date} » (format attendu 2026-12-05 ou 05/12/2026).`);
    const id = r.id || (date + '-' + slug(r.ville));
    const m = mediaManifest[id] || {};
    const logos = [media(r.logo_partenaire)].filter(Boolean).concat((m.logos || []).map(l => media(l.src)));
    return {
      id, publie: oui(r.publie), date, annee: date.slice(0, 4), discussion,
      date_fr: mois ? MOIS[+mois[2] - 1] + ' ' + mois[1] : date ? dateFr(date) : 'date à définir',
      heure: r.heure || '', ville: r.ville, lieu: r.lieu || '', titre: r.titre || r.ville, theme: r.theme || '',
      description: r.description || '', lien_inscription: lien(r.lien_inscription), texte_bouton: r.texte_bouton || 'S\'inscrire',
      partenaire: r.partenaire || '', logos: r.logo_partenaire ? [media(r.logo_partenaire)] : logos,
      lat: r.lat ? nombre(r.lat) : null, lon: r.lon ? nombre(r.lon) : null,
      passee: date && date < today,
      media: (m.media || []).map(x => ({ ...x, src: media(x.src) })),
      couverture: ((m.media || []).find(x => x.type === 'image') || null),
      url: discussion ? '' : '/rencontres/' + id + '/', propositions: [], chiffres: []
    };
  });
  /* En discussion sans date : listés à part, hors frise et carte. */
  const discussion_sans_date = toutes.filter(r => r.publie && r.discussion && !r.date);
  toutes.splice(0, toutes.length, ...toutes.filter(r => r.date));
  toutes.forEach(r => { if (r.couverture) r.couverture = { ...r.couverture, src: media(r.couverture.src) }; });
  const rencontres = toutes.filter(r => r.publie).sort((a, b) => a.date.localeCompare(b.date));
  const parId = Object.fromEntries(rencontres.map(r => [r.id, r]));
  const ids = new Set(toutes.map(r => r.id));

  /* Propositions */
  const COLS = ['pas_du_tout', 'plutot_pas', 'motus', 'plutot', 'tout_a_fait'];
  /* Répartit `sur` unités entre les cinq colonnes (plus forts restes) : la somme tombe juste. */
  const repartir = (n, sur) => {
    const t = n.reduce((a, b) => a + b, 0); if (!t) return n.map(() => 0);
    const brut = n.map(x => x * sur / t), ent = brut.map(Math.floor);
    let reste = sur - ent.reduce((a, b) => a + b, 0);
    brut.map((x, i) => [x - ent[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (reste-- > 0) ent[i]++; });
    return ent;
  };
  const propositions = tables.propositions.filter(p => oui(p.publie)).map(p => {
    const n = COLS.map(c => Math.round(nombre(p[c])));
    const total = n.reduce((a, b) => a + b, 0);
    const accord = n[3] + n[4], desaccord = n[0] + n[1];
    const r = parId[p.rencontre];
    if (!ids.has(p.rencontre)) avert.push(`Propositions, ligne ${p._ligne} : rencontre « ${p.rencontre} » inconnue dans l'onglet Rencontres.`);
    else if (!r) avert.push(`Propositions, ligne ${p._ligne} : la rencontre « ${p.rencontre} » n'est pas publiée, la proposition est masquée.`);
    if (!total) avert.push(`Propositions, ligne ${p._ligne} : aucun vote renseigné.`);
    return {
      id: p.id || 'p' + p._ligne, texte: p.texte, sous_theme: p.sous_theme || '', a_la_une: oui(p.a_la_une), ordre: p.ordre, _ligne: p._ligne,
      votes: n, total, passer: Math.round(nombre(p.passer)),
      // Seuls ces deux-là sortent sur le site : des parts, jamais le nombre de votes.
      pcts: repartir(n, 100), poignees: repartir(n, 40),
      accord_pct: total ? Math.round(accord / total * 100) : 0,
      desaccord_pct: total ? Math.round(desaccord / total * 100) : 0,
      motus_pct: total ? Math.round(n[2] / total * 100) : 0,
      score: total ? (n[0] + 2 * n[1] + 3 * n[2] + 4 * n[3] + 5 * n[4]) / total : 0,
      rencontre: r ? { id: r.id, ville: r.ville, date_fr: r.date_fr, titre: r.titre, theme: r.theme, url: r.url } : null
    };
  }).filter(p => p.rencontre && p.total);
  /* Ordre : colonne « ordre » si remplie, sinon de la plus soutenue à la plus rejetée. */
  propositions.sort((a, b) => (nombre(a.ordre) || 1e9) - (nombre(b.ordre) || 1e9) || b.score - a.score);
  propositions.forEach(p => parId[p.rencontre.id].propositions.push(p));

  /* Chiffres */
  const chiffres = { global: [] };
  tables.chiffres.filter(c => oui(c.publie)).sort(parOrdre).forEach(c => {
    const o = { valeur: c.valeur, libelle: c.libelle, detail: c.detail || '' };
    const k = (c.rencontre || '').trim();
    if (!k || /^(toutes|global|tous)$/i.test(k)) chiffres.global.push(o);
    else if (parId[k]) parId[k].chiffres.push(o);
    else avert.push(`Chiffres, ligne ${c._ligne} : rencontre « ${k} » inconnue ou non publiée.`);
  });

  const simple = (t, img) => t.filter(x => oui(x.publie)).sort(parOrdre).map(x => ({ ...x, [img]: media(x[img]), lien: lien(x.lien) }));
  const organisations = simple(tables.organisations, 'image');
  const equipe = simple(tables.equipe, 'photo');
  const partenaires = simple(tables.partenaires, 'logo');

  const calees = rencontres.filter(r => !r.discussion);
  const passees = calees.filter(r => r.passee).reverse();
  const a_venir = calees.filter(r => !r.passee);
  const en_discussion = rencontres.filter(r => r.discussion && !r.passee);
  return {
    source: tables._source, construit_le: new Date().toISOString(), avertissements: avert,
    rencontres, calees, passees, a_venir, en_discussion, discussion_sans_date, prochaine: a_venir[0] || null,
    avec_resultats: passees.filter(r => r.propositions.length),
    propositions, a_la_une: propositions.filter(p => p.a_la_une),
    chiffres, organisations, equipe, partenaires
  };
}
