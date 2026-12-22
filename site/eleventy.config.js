// Site etonnamment.fr — Eleventy.
//   contenu/   les textes (Markdown)            → src/_data/contenu.js
//   donnees/   d'où viennent les données        → src/_data/donnees.js (Google Sheet ou CSV)
//   src/       les pages et gabarits (le design)
//   assets/ css/ js/   copiés tels quels
import markdownIt from 'markdown-it';

const md = markdownIt({ html: true, typographer: false, breaks: false });

/* Typographie française : espace insécable avant ? ! : ; » et après «, dans le texte seulement (pas dans les balises). */
function typo(html) {
  return String(html).split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : part
    .replace(/'/g, '’')
    .replace(/ ([?!:;»])/g, '\u00a0$1')
    .replace(/« /g, '«\u00a0')
    .replace(/(\d) (%|€)/g, '$1\u00a0$2')
  ).join('');
}

export default function (cfg) {
  cfg.addPassthroughCopy({ assets: 'assets', css: 'css', js: 'js' });
  cfg.addWatchTarget('contenu/');
  cfg.addWatchTarget('donnees/');
  cfg.addWatchTarget('lib/');

  cfg.addFilter('md', s => typo(md.render(String(s || ''))));          // bloc : paragraphes
  cfg.addFilter('mdi', s => typo(md.renderInline(String(s || ''))));   // en ligne : pas de <p>
  cfg.addFilter('typo', s => typo(String(s || '')));
  /* « Étonnamment d'accord » mis en forme (manifeste de l'accueil) ; *italique* = manuscrit. */
  cfg.addFilter('marque', s => String(s || '').replace(/Étonnamment(\s|&nbsp;|\u00a0)d[’']accord/g,
    '<span class="brand-word">Étonnamment</span> <span class="script">d’accord</span>'));
  // Chiffre clé : « Plus de 150 » → les mots avant le nombre en plus petit.
  cfg.addFilter('valeur', v => { const t = typo(String(v ?? '')); const m = /^([^\d+−-][^\d]*?)(?:\s|&nbsp;|\u00a0)+(?=[\d+−-])/.exec(t); return m ? `<small class="chiffre-pre">${m[1]}</small> ${t.slice(m[0].length)}` : t; });
  cfg.addFilter('par_id', (liste, id) => (liste || []).find(x => x.id === id) || null);
  // Étapes du format + « Et à la fin » marqué comme tel, en une seule liste.
  // Deux courbes de Gauss (avant / après) pour le thermomètre, en coordonnées SVG 0–1000 × 0–300.
  cfg.addFilter('courbes', t => {
    const L = 1000, H = 300, haut = 40;
    const dens = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / s;
    const pic = Math.max(dens(0, 0, t.avant.ecart_type), dens(0, 0, t.apres.ecart_type));
    const y = v => H - (H - haut) * v / pic;
    const trace = ({ moyenne: m, ecart_type: s }) => {
      const pts = [];
      for (let x = 0; x <= 100; x += 1) pts.push(`${x * L / 100},${y(dens(x, m, s)).toFixed(1)}`);
      return { ligne: 'M' + pts.join(' L'), aire: `M0,${H} L${pts.join(' L')} L${L},${H} Z`, x: m * L / 100, y: +y(dens(m, m, s)).toFixed(1), haut: +(y(dens(m, m, s)) / H * 100).toFixed(1) };
    };
    return { L, H, avant: trace(t.avant), apres: trace(t.apres) };
  });
  cfg.addFilter('concat_fin', (etapes, fin) => (etapes || []).concat(fin ? [{ ...fin, est_fin: true }] : []));
  cfg.addFilter('json', v => JSON.stringify(v));
  cfg.addFilter('limite', (a, n) => (a || []).slice(0, n));
  cfg.addFilter('nombre_fr', n => String(n).replace('.', ','));

  return {
    dir: { input: 'src', includes: '_gabarits', data: '_data', output: '_site' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk'
  };
}
