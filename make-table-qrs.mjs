// Génère app/tables-qr.html : une page imprimable, un QR code par tablée.
//
//   npm i --no-save qrcode        (hors dépôt : pas de package.json ici)
//   node make-table-qrs.mjs [nombre-de-tablées] [url-de-l-app]
//
// Chaque QR code ouvre l'app avec `?t=<nom de la tablée>` : scanner place la
// personne à cette tablée (et l'y DÉPLACE si elle en avait une autre) — voir
// server/pb_hooks/join-table.pb.js. Les noms viennent de app/shared/questions.js,
// donc la même règle que partout (1A…5A puis 1B…5B).
import QRCode from 'qrcode';
import fs from 'node:fs';
import vm from 'node:vm';

const count = parseInt(process.argv[2] || '10', 10);
const base = (process.argv[3] || 'https://app.etonnamment.fr/app/').replace(/\/?$/, '/');

const win = {};
vm.runInNewContext(fs.readFileSync('app/shared/questions.js', 'utf8'), { window: win, console });

const cells = [];
for (let n = 1; n <= count; n++) {
  const label = win.islandLabel(n);
  const url = `${base}?t=${label}`;
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  cells.push(`<section class="cell"><div class="label">${label}</div>${svg}` +
    `<div class="theme">${win.islandTheme(n) || ''}</div><div class="url">${url}</div></section>`);
}

fs.writeFileSync('app/tables-qr.html', `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>QR codes des tablées — Étonnamment d'accord</title>
<style>
  body { font-family: Inter, system-ui, sans-serif; margin: 0; color: #1c2b2d; }
  header { padding: 16px 24px; }
  header p { margin: 4px 0; color: #555; max-width: 70ch; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); }
  .cell { break-inside: avoid; page-break-inside: avoid; text-align: center; padding: 24px 16px; border: 1px dashed #bbb; }
  .label { font-size: 72px; font-weight: 900; line-height: 1; }
  .cell svg { width: 70%; max-width: 360px; height: auto; margin: 8px auto; display: block; }
  .theme { font-size: 20px; font-weight: 600; min-height: 1.3em; }
  .url { font-size: 12px; color: #777; margin-top: 6px; word-break: break-all; }
  @media print { header { display: none; } @page { margin: 8mm; } .cell { height: 128mm; box-sizing: border-box; } }
</style></head><body>
<header>
  <h1>QR codes des tablées</h1>
  <p>Un QR code par tablée : le scanner place la personne à cette tablée, à tout moment de la soirée — et l'y déplace si elle en avait déjà une autre. Imprimer (4 par page), découper, poser sur la table.</p>
  <p>Régénérer avec <code>node make-table-qrs.mjs ${count}</code> si le nombre de tablées change.</p>
</header>
<div class="grid">
${cells.join('\n')}
</div></body></html>
`);
console.log('app/tables-qr.html écrit —', count, 'tablées, base', base);
