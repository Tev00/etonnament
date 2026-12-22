// Textes du site : contenu/*.md et contenu/rencontres/*.md → { accueil: {…, corps}, …, rencontres_recits: { id: {…} } }
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { ROOT } from '../../lib/donnees.mjs';

function lire(f) {
  try {
    const { data, content } = matter(fs.readFileSync(f, 'utf8'));
    return { ...data, corps: content.trim() };
  } catch (e) {
    const where = e.mark ? ` (ligne ${e.mark.line + 1})` : '';
    throw new Error(`Texte illisible dans ${path.relative(ROOT, f)}${where} : ${e.reason || e.message}.\n` +
      `Astuce : une ligne qui contient « : » au milieu du texte doit être mise entre guillemets, ex. texte: "Il y a deux options : A ou B."`);
  }
}

export default function () {
  const dir = path.join(ROOT, 'contenu');
  const out = { rencontres_recits: {} };
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.md')) out[f.replace(/\.md$/, '').replace(/-/g, '_')] = lire(path.join(dir, f));
  const rd = path.join(dir, 'rencontres');
  if (fs.existsSync(rd)) for (const f of fs.readdirSync(rd)) if (f.endsWith('.md') && !f.startsWith('_')) out.rencontres_recits[f.replace(/\.md$/, '')] = lire(path.join(rd, f));
  return out;
}
