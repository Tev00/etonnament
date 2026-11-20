/* Résultats du vote, « Vote 2 » (projection.html?viz=2) : une courbe de
 * distribution remplie de sable (SandKit, voir shared/sandkit/, MIT).
 *
 * Module ES, chargé par projection.html ; il expose `window.VoteSand` aux
 * scripts classiques de la page.
 *
 *   var vs = VoteSand.create([c1..c5 canvas], [col1..col5]);
 *   vs.setData(id, [n1..n5])   // → Promise ; rejette si WebGL2 est absent
 *   vs.reset()                 // oublie tout : le prochain setData rejoue la chute
 *   vs.resize()                // à rappeler si la fenêtre change de taille
 *
 * Principe : les cinq décomptes sont lissés en UNE courbe continue sur toute la
 * largeur (somme de gaussiennes centrées sur les cinq niveaux, avec miroirs aux
 * bords). SandKit n'admet qu'une couleur par canvas : il y a donc cinq canvas
 * côte à côte, chacun ne dessinant que sa tranche de courbe dans la couleur de
 * son niveau. Les cinq tranches se raccordent parce que chaque image source a
 * l'aspect 1 / pictureScale (elle couvre toute la largeur du canvas).
 *
 * Réglages SandKit : tout est au défaut sauf l'entrée (chute lente, depuis le
 * haut de l'écran — option locale `cloudSide`), pas d'inclinaison à la souris
 * (`tilt: 0`) ni de balancement (`sway: 0`, sinon les tranches se décollent).
 * Densité : la tranche la plus grande reçoit le nombre de grains par défaut
 * (40 000), les autres un nombre proportionnel à leur surface. */
import { SandKit } from './sandkit/index.js';

const LEVELS = 5;
const SIGMA = 0.085;           // finesse du lissage, en fraction de la largeur
const DEFAULT_COUNT = 40000;   // grains par défaut de SandKit
const RASTER = 400;            // largeur de l'image source d'une tranche
const MAX_HEIGHT = 0.44;       // la courbe la plus haute : 44 % de la hauteur d'écran
const LIVE_DEBOUNCE_MS = 1500; // des votes qui bougent : on ne rejoue pas à chaque vote

function curveOf(counts) {
  const centres = counts.map((_, i) => (i + 0.5) / LEVELS);
  const f = x => {
    let y = 0;
    counts.forEach((n, i) => {
      for (const c of [centres[i], -centres[i], 2 - centres[i]]) {   // + miroirs aux bords
        const z = (x - c) / SIGMA;
        y += n * Math.exp(-z * z / 2);
      }
    });
    return y;
  };
  let fmax = 0;
  for (let k = 0; k <= 400; k++) fmax = Math.max(fmax, f(k / 400));
  const areas = counts.map((_, i) => {
    let a = 0;
    for (let k = 0; k < 100; k++) a += f((i + (k + 0.5) / 100) / LEVELS);
    return a / fmax;
  });
  return { f, fmax, areas };
}

/* SandKit cale l'image sur le côté COURT du canvas ; sur un canvas haut et
 * étroit (toute la hauteur de l'écran) il faut donc agrandir (pictureScale,
 * plafonné à 2) puis recaler vers le bas (offsetY). */
function fitFor(canvas) {
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  const pictureScale = Math.min(2, ch / cw);
  const share = pictureScale * cw / ch;
  return { pictureScale, share, offsetY: -(1 - share) / 2 };
}

function sliceShape(name, i, curve, canvas) {
  return {
    name,
    raster: async () => {
      const fit = fitFor(canvas);
      const W = RASTER, H = Math.round(RASTER * fit.pictureScale);
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#000';
      const maxRows = H * (MAX_HEIGHT * window.innerHeight / (fit.share * canvas.clientHeight));
      g.beginPath();
      g.moveTo(0, H);
      for (let px = 0; px <= W; px++) {
        const x = (i + px / W) / LEVELS;
        g.lineTo(px, H - 2 - Math.max(2, maxRows * curve.f(x) / curve.fmax));
      }
      g.lineTo(W, H);
      g.closePath();
      g.fill();
      return { line: { w: W, h: H, data: g.getImageData(0, 0, W, H).data } };
    }
  };
}

function create(canvases, colors) {
  let sands = [];
  let serial = 0, uid = 0;
  let lastKey = null, lastId = null, data = null, timer = null;

  function dispose() {
    sands.forEach(s => { if (s) s.dispose(); });
    sands = [];
  }

  async function build() {
    const mine = ++serial;
    dispose();
    if (!data || data.counts.every(n => n === 0)) return;
    if (canvases.some(c => c.clientWidth < 2 || c.clientHeight < 2)) { lastKey = null; return; }   // pas encore visible
    const curve = curveOf(data.counts);
    const maxArea = Math.max(...curve.areas, 1e-9);
    const made = [];
    try {
      canvases.forEach((canvas, i) => {
        const fit = fitFor(canvas);
        const count = Math.max(1000, Math.round(DEFAULT_COUNT * curve.areas[i] / maxArea));
        made.push(new SandKit(canvas, {
          shapes: [sliceShape('c' + i + '-' + (++uid), i, curve, canvas)],
          options: {
            color: colors[i], count,
            pictureScale: fit.pictureScale, offsetY: fit.offsetY,
            introMs: 6500, tilt: 0, sway: 0,
            cloudSide: -1, scatterPhase: 0.92, scatterReach: 0, scatterDepth: 0, flightFade: 0
          },
          onError: e => console.warn('SandKit', e)
        }));
      });
    } catch (err) {                      // WebGL2 indisponible : l'appelant bascule sur l'écran à barres
      made.forEach(s => s.dispose());
      throw err;
    }
    if (mine !== serial) { made.forEach(s => s.dispose()); return; }
    sands = made;
    await Promise.all(made.map(s => s.ready.catch(e => console.warn('SandKit', e))));
  }

  return {
    setData(id, counts) {
      const key = id + '|' + counts.join(',');
      if (key === lastKey) return Promise.resolve();
      const sameStatement = id === lastId && sands.length > 0;
      lastKey = key; lastId = id;
      data = { id, counts: counts.slice() };
      clearTimeout(timer);
      if (sameStatement) {                // chiffres qui bougent en direct : on patiente
        timer = setTimeout(() => build().catch(e => console.warn(e)), LIVE_DEBOUNCE_MS);
        return Promise.resolve();
      }
      return build();
    },
    reset() {
      clearTimeout(timer);
      serial++;
      lastKey = lastId = null; data = null;
      dispose();
    },
    resize() {
      if (!data) return;
      clearTimeout(timer);
      timer = setTimeout(() => build().catch(e => console.warn(e)), 300);
    }
  };
}

window.VoteSand = { create };
if (typeof window.__voteSandReady === 'function') window.__voteSandReady();
