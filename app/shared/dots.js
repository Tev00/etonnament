/* Étonnamment d'accord — « un point par participant » sur la projection.
 *
 * Un seul canvas plein écran, transparent, derrière le texte. Chaque point est
 * une personne. Selon l'étape, les points se rangent autrement :
 *
 *   arrive   accueil, clôture… : tout le monde en tournesol, les nouveaux
 *            arrivent par le bas et font une onde en se posant
 *   entry    mission d'entrée : une colonne par nombre de réponses données,
 *            chaque réponse fait sauter le point d'une colonne vers la droite
 *   tables   consigne, tablées : un groupe par tablée
 *   polquiz  question : les tablées qui ont répondu s'allument ;
 *            révélation : chaque tablée rejoint la colonne de sa réponse
 *   props    propositions : la tablée qui écrit sautille, celle qui s'est
 *            arrêtée depuis 30 s se pose, un cercle en pointillé dit qu'elle a
 *            entamé une 2e proposition, le ciel dit « retenue par la régie »
 *   vote     une colonne par nombre d'énoncés votés : 1, 2, 3… toutes
 *   results  un énoncé : chaque vote est une poignée de 14 à 32 grains de
 *            sable qui tombent du ciel dans la colonne de la réponse, sans
 *            rebond ; un avis qui change glisse, grain après grain, vers sa
 *            nouvelle colonne (moteur « sable » à part, voir sandLayout)
 *
 * Les données viennent de GET /api/projection-dots (server/pb_hooks/
 * projection-dots.pb.js), qui ne donne jamais d'identifiant : la clé d'un
 * point change d'un mode à l'autre. Quand le mode change, les nouveaux points
 * reprennent la place des anciens, pour que la salle voie le même nuage se
 * réorganiser plutôt que disparaître.
 *
 * Usage : var d = Dots.create(canvas); d.show({ data, field, columns? });
 *         d.hide();
 */
(function (global) {
  'use strict';

  /* ---- Palette de marque (base.css) ----------------------------------- */
  function hexToRgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function mix(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return '#' + A.map(function (v, i) {
      var x = Math.round(v + (B[i] - v) * t).toString(16);
      return x.length < 2 ? '0' + x : x;
    }).join('');
  }
  var C = {
    petrol: '#294f51',
    terra: '#9a3e2c',
    sky: '#419abf',
    ble: '#9c5f2a',
    sand: '#D9CBB8',
    muted: '#6B7D7E',
    white: '#FFFFFF'
  };
  C.skyLight = mix(C.sky, C.white, 0.45);
  C.terraLight = mix(C.terra, C.white, 0.45);
  C.teal = mix(C.sky, C.petrol, 0.5);
  var FAMILY = [C.petrol, C.terra, C.sky, C.ble];
  var THEME_COLORS = [C.sky, C.terra, C.ble, C.petrol, C.teal];
  var VOTE_COLORS = [C.terra, C.terraLight, C.sand, C.skyLight, C.sky];
  var VOTE_INDEX = { disagree_strong: 0, disagree: 1, neutral: 2, agree: 3, agree_strong: 4 };

  var FONT_TITLE = '"Londrina Solid", sans-serif';
  var FONT_TEXT = '"Inter", system-ui, sans-serif';

  /* Petit hachage stable : position de départ, gigue et phase d'un point
   * dépendent de sa clé, pas du hasard d'une frame. */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }

  function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }

  /* ---- Géométrie ------------------------------------------------------- */
  var GAP = 1.22;                 // espace entre deux points, en diamètres

  // Rayon commun à toutes les colonnes : une personne fait la même taille
  // partout à l'écran, sinon la colonne la plus pleine paraîtrait moins pleine.
  function fitColumns(maxN, cw, ch, maxR) {
    var lo = 1, hi = Math.max(1.5, maxR);
    for (var it = 0; it < 22; it++) {
      var r = (lo + hi) / 2, d = 2 * r * GAP;
      var per = Math.max(1, Math.floor(cw / d));
      var rows = Math.ceil(Math.max(1, maxN) / per);
      if (rows * d * 0.9 + d * 0.1 <= ch) lo = r; else hi = r;
    }
    return lo;
  }

  // Empile des points du bas vers le haut dans `rect`, rangées décalées.
  function stack(keys, rect, r, place) {
    var d = 2 * r * GAP;
    var per = Math.max(1, Math.floor(rect.w / d));
    var rows = Math.ceil(keys.length / per);
    var rowW = Math.min(per, Math.max(1, keys.length)) * d;
    var x0 = rect.x + (rect.w - rowW) / 2;
    keys.forEach(function (k, i) {
      var row = Math.floor(i / per), col = i % per;
      var shift = per > 1 ? (row % 2 ? 0.25 : -0.25) * d : 0;
      place(k,
        x0 + col * d + d / 2 + shift + (hash(k) - 0.5) * r * 0.16,
        rect.y + rect.h - d / 2 - row * d * 0.9 + (hash(k + 'y') - 0.5) * r * 0.16,
        i);
    });
    // Haut de la pile : le compteur de la colonne se pose juste au-dessus.
    return rect.y + rect.h - (rows ? (rows - 1) * d * 0.9 + d : 0);
  }

  // Tournesol (spirale de Vogel) : un nuage rond et serré, qui grandit par
  // l'extérieur — le dernier arrivé se pose au bord, jamais au milieu.
  function sunflowerRadius(n, r) { return 0.56 * 2 * r * GAP * Math.sqrt(Math.max(1, n)) + r; }
  function sunflower(keys, cx, cy, r, place) {
    var c = 0.56 * 2 * r * GAP;
    keys.forEach(function (k, i) {
      var rad = c * Math.sqrt(i + 0.5);
      var a = i * 2.399963;
      place(k, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, i);
    });
  }
  function fitSunflower(maxN, radius, maxR) {
    return Math.min(maxR, radius / (0.56 * 2 * GAP * Math.sqrt(Math.max(1, maxN)) + 1));
  }

  /* ---- Moteur ---------------------------------------------------------- */
  /* opts.width / opts.height : taille VIRTUELLE fixe (aperçu de la régie).
   * Le canvas est alors dessiné à cette taille et réduit en CSS à la largeur
   * de son conteneur : l'aperçu est la projection en miniature, mêmes
   * proportions, même mise en page. Sans opts : plein écran. */
  function create(canvas, opts) {
    opts = opts || {};
    // Agrandit les textes (aperçu réduit de la régie, sinon illisibles).
    var TS = opts.textScale || 1;
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1;
    var dots = Object.create(null);   // clé -> point
    var order = [];                   // clés vivantes, ordre d'arrivée
    var ripples = [];
    var labels = [];
    var labelAlpha = 1;
    var spec = null;
    var mode = null;
    var running = false;
    var visible = false;
    var t0 = performance.now();

    function resize() {
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (opts.width) {
        W = opts.width; H = opts.height;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        canvas.style.aspectRatio = W + ' / ' + H;
        return;
      }
      W = global.innerWidth; H = global.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
    }
    resize();
    global.addEventListener('resize', function () {
      resize();
      if (spec && typeof spec.refresh === 'function') spec.refresh();
      else if (spec) layout();
    });

    function vh(n) { return H * n / 100; }

    function measure(text, size, font, weight) {
      ctx.font = (weight || 400) + ' ' + size + 'px ' + font;
      return ctx.measureText(text).width;
    }
    function ellipsize(text, size, font, weight, maxW) {
      if (measure(text, size, font, weight) <= maxW) return text;
      while (text.length > 1 && measure(text + '…', size, font, weight) > maxW) text = text.slice(0, -1);
      return text + '…';
    }

    /* En-tête d'une zone : un gros chiffre terracotta puis une légende. */
    function header(F, n, caption, extra) {
      var size = TS * Math.max(vh(3.6), Math.min(F.h * 0.13, vh(7)));
      var nTxt = String(n);
      labels.push({ text: nTxt, x: F.x, y: F.y + size * 0.85, size: size, font: FONT_TITLE, weight: 900, color: C.terra, align: 'left', scaled: true });
      var nw = measure(nTxt, size, FONT_TITLE, 900);
      var cs = size * 0.42;
      labels.push({ text: caption, x: F.x + nw + size * 0.25, y: F.y + size * 0.85, size: cs, font: FONT_TEXT, weight: 500, color: C.petrol, align: 'left', scaled: true });
      if (extra) {
        var cw = measure(caption, cs, FONT_TEXT, 500);
        labels.push({ text: extra, x: F.x + nw + size * 0.25 + cw + cs * 0.8, y: F.y + size * 0.85, size: cs, font: FONT_TEXT, weight: 400, color: C.muted, align: 'left', scaled: true });
      }
      return size * 1.25;
    }

    function legend(F, items) {
      var size = TS * Math.min(vh(2.2), 22);
      var x = F.x, y = F.y + F.h - size * 0.3;
      items.forEach(function (it) {
        labels.push({ kind: it.ring ? 'ring' : 'dot', x: x + size * 0.45, y: y - size * 0.35, r: size * 0.42, color: it.color });
        var txt = it.text;
        labels.push({ text: txt, x: x + size * 1.2, y: y, size: size, font: FONT_TEXT, weight: 400, color: C.petrol, align: 'left', scaled: true });
        x += size * 1.2 + measure(txt, size, FONT_TEXT, 400) + size * 1.6;
      });
      return size * 1.8;
    }

    /* Grille des tablées : 1A…5A sur la première ligne, 1B…5B dessous, comme
       la salle (et la grille des thèmes à l'écran « Tablées »). */
    function tableGrid(F, islands, maxN, labelH) {
      var per = (global.ISLAND_THEMES || []).length || 5;
      // Deux lignes (A au-dessus de B) si la place est haute, une seule
      // bande si elle est basse et large (sous une question du Pol' quiz).
      function radiusFor(p) {
        var c = Math.min(p, Math.max(1, islands)), rw = Math.max(1, Math.ceil(islands / p));
        return Math.min(F.w / c, F.h / rw - labelH) / 2 * 0.86;
      }
      if (islands > per && islands <= per * 2 && radiusFor(islands) > radiusFor(per) * 1.15) per = islands;
      var cols = Math.min(per, Math.max(1, islands));
      var rows = Math.max(1, Math.ceil(islands / per));
      var cw = F.w / cols, ch = F.h / rows;
      var radius = Math.min(cw, ch - labelH) / 2 * 0.86;
      var r = fitSunflower(Math.max(4, maxN), radius, vh(2.1));
      var cells = {};
      for (var n = 1; n <= islands; n++) {
        var col = (n - 1) % per, row = Math.floor((n - 1) / per);
        cells[n] = {
          cx: F.x + cw * (col + 0.5),
          cy: F.y + ch * row + (ch - labelH) / 2,
          ly: F.y + ch * row + ch - labelH * 0.3,
          w: cw
        };
      }
      return { cells: cells, r: r, labelH: labelH };
    }

    function byTable(list) {
      var m = {};
      list.forEach(function (d) { (m[d.t] = m[d.t] || []).push(d.k); });
      return m;
    }

    function islandCount(data) {
      var max = data.islands || 0;
      (data.dots || []).forEach(function (d) { if (d.t > max) max = d.t; });
      return max;
    }

    function label(n) { return global.islandLabel ? global.islandLabel(n) : String(n); }

    /* ---- Une mise en page par mode -------------------------------------
     * Chacune remplit `targets` (clé -> {x, y, r, color, anim, group, halo})
     * et `labels`, et dit d'où naissent les nouveaux points (`spawn`). */
    var LAYOUTS = {
      arrive: function (data, F, T) {
        var keys = data.dots.map(function (d) { return d.k; });
        var n = keys.length;
        var top = n
          ? header(F, n, n > 1 ? 'personnes connectées' : 'personne connectée')
          : header(F, '…', 'en attente des premières personnes');
        var B = { x: F.x, y: F.y + top, w: F.w, h: F.h - top };
        var r = fitSunflower(n, Math.min(B.w, B.h) / 2 * 0.95, vh(2.2));
        sunflower(keys, B.x + B.w / 2, B.y + B.h / 2, r, function (k, x, y) {
          T[k] = { x: x, y: y, r: r, color: FAMILY[Math.floor(hash(k) * FAMILY.length)], group: 'all' };
        });
        return function (k) {   // on entre par le bas, comme dans la salle
          return { x: B.x + hash(k + 's') * B.w, y: H + 30 };
        };
      },

      entry: function (data, F, T) {
        var Q = (global.QUESTIONS || []).length || 9;
        var cols = [];
        for (var c = 0; c <= Q; c++) cols.push([]);
        data.dots.forEach(function (d) { cols[Math.min(Q, d.n)].push(d.k); });
        var done = cols[Q].length, n = data.dots.length;
        var started = n - done - cols[0].length;
        var top = header(F, done + ' / ' + n, 'ont terminé', started ? plural(started, 'personne en cours', 'personnes en cours') : '');

        var lblSize = Math.min(vh(2.1), 22);
        var bottom = lblSize * 3.6;
        var countH = lblSize * 1.6;
        var B = { x: F.x, y: F.y + top + countH, w: F.w, h: F.h - top - bottom - countH };
        var cw = B.w / (Q + 1);
        var max = 0;
        cols.forEach(function (l) { if (l.length > max) max = l.length; });
        var r = fitColumns(max, cw * 0.86, B.h, vh(2));

        function sectionOf(i) {      // section de la i-ème question (1-indexée)
          var q = global.QUESTIONS && global.QUESTIONS[i - 1];
          return q && q.section ? q.section : '';
        }
        var sections = [];
        cols.forEach(function (keys, i) {
          var sec = i === 0 ? '' : i === Q ? 'done' : sectionOf(i);
          if (sec && sec !== 'done' && sections.indexOf(sec) < 0) sections.push(sec);
          var color = i === 0 ? C.sand
            : i === Q ? C.petrol
            : [C.sky, C.ble, C.terra][Math.max(0, sections.indexOf(sec)) % 3];
          var rect = { x: B.x + cw * i + cw * 0.07, y: B.y, w: cw * 0.86, h: B.h };
          var topY = stack(keys, rect, r, function (k, x, y) {
            T[k] = { x: x, y: y, r: r, color: color, group: 'c' + i, halo: i === Q };
          });
          var cx = B.x + cw * (i + 0.5);
          labels.push({ kind: 'count', text: String(keys.length), x: cx, y: topY - lblSize * 0.5, size: lblSize * 1.3, font: FONT_TITLE, weight: 900, color: keys.length ? C.petrol : C.sand, align: 'center' });
          var name = i === 0 ? 'Pas encore' : i === Q ? 'Terminé ✓' : String(i);
          labels.push({ text: ellipsize(name, lblSize, FONT_TEXT, 600, cw * 0.95), x: cx, y: B.y + B.h + lblSize * 1.4, size: lblSize, font: FONT_TEXT, weight: 600, color: i === Q ? C.petrol : C.muted, align: 'center' });
        });
        // Accolades de section sous les numéros : « Partie 1 », « Partie 2 »…
        sections.forEach(function (sec, si) {
          var first = -1, last = -1;
          for (var i = 1; i < Q; i++) if (sectionOf(i) === sec) { if (first < 0) first = i; last = i; }
          if (first < 0) return;
          var x1 = B.x + cw * first + cw * 0.12, x2 = B.x + cw * (last + 1) - cw * 0.12;
          var y = B.y + B.h + lblSize * 2.2;
          var col = [C.sky, C.ble, C.terra][si % 3];
          labels.push({ kind: 'line', x: x1, y: y, x2: x2, y2: y, color: col, w: 2 });
          labels.push({ text: sec, x: (x1 + x2) / 2, y: y + lblSize * 1.25, size: lblSize * 0.9, font: FONT_TEXT, weight: 500, color: col, align: 'center' });
        });
        labels.push({ text: 'réponses données →', x: B.x + B.w, y: B.y + B.h + lblSize * 3.45, size: lblSize * 0.85, font: FONT_TEXT, weight: 400, color: C.muted, align: 'right' });
        return null;
      },

      tables: function (data, F, T) {
        var islands = islandCount(data);
        var groups = byTable(data.dots);
        var max = 0;
        Object.keys(groups).forEach(function (t) { max = Math.max(max, groups[t].length); });
        var top = header(F, data.dots.length, data.dots.length > 1 ? 'personnes à table' : 'personne à table');
        var B = { x: F.x, y: F.y + top, w: F.w, h: F.h - top };
        var lblSize = Math.min(vh(2.6), 28);
        var G = tableGrid(B, islands, max, lblSize * 1.8);
        for (var n = 1; n <= islands; n++) {
          var keys = groups[n] || [];
          var color = THEME_COLORS[(n - 1) % THEME_COLORS.length];
          var cell = G.cells[n];
          sunflower(keys, cell.cx, cell.cy, G.r, function (k, x, y) {
            T[k] = { x: x, y: y, r: G.r, color: color, group: 't' + n };
          });
          labels.push({ text: label(n) + (keys.length ? '  · ' + keys.length : ''), x: cell.cx, y: cell.ly, size: lblSize, font: FONT_TITLE, weight: 900, color: keys.length ? color : C.sand, align: 'center' });
        }
        return null;
      },

      polquiz: function (data, F, T, boxes) {
        var islands = islandCount(data);
        var groups = byTable(data.dots);
        var tables = data.tables || {};
        var seatedTables = Object.keys(groups).length;
        var q = null;
        (global.POLQUIZ || []).forEach(function (x) { if (x.key === data.question) q = x; });
        var lblSize = Math.min(vh(2.4), 26);

        if (data.phase === 'reveal' && q && boxes && boxes.length === q.options.length) {
          // Chaque tablée se pose dans la case de la réponse qu'elle a donnée
          // (les cases sont celles du texte projeté, passées par la page).
          var per = q.options.map(function () { return []; });
          Object.keys(groups).map(Number).sort(function (x, y) { return x - y; }).forEach(function (n) {
            q.options.forEach(function (o, oi) { if (o.key === tables[n]) per[oi].push(n); });
          });
          boxes.forEach(function (bx, oi) {
            if (!bx.label) return;
            var ok = q.options[oi].key === q.correct;
            labels.push({ kind: 'box', x: bx.x, y: bx.y, w: bx.w, h: bx.h, color: ok ? C.sky : C.sand, fill: ok });
            labels.push({ text: ellipsize(bx.label, bx.h * 0.32, FONT_TEXT, 600, bx.w * 0.27), x: bx.x + bx.h * 0.25, y: bx.y + bx.h * 0.6, size: bx.h * 0.32, font: FONT_TEXT, weight: 600, color: C.petrol, align: 'left' });
          });
          var areas = boxes.map(function (bx) {
            return { x: bx.x + bx.w * 0.3, y: bx.y + 6, w: bx.w * 0.7 - 12, h: bx.h - 12 };
          });
          var size = 0;
          Object.keys(groups).forEach(function (t) { size = Math.max(size, groups[t].length); });
          // Plus grand rayon pour lequel toutes les tablées tiennent dans leur case.
          function flow(r, oi, place) {
            var d = 2 * r * GAP, A = areas[oi], x = A.x, row = 0, tag = d * 1.7;
            for (var i = 0; i < per[oi].length; i++) {
              var n = per[oi][i], w = tag + (groups[n] || []).length * d + d * 0.6;
              if (x + w > A.x + A.w && x > A.x) { x = A.x; row++; }
              if (place) place(n, x, A.y + d / 2 + row * d * 1.1, tag, d);
              x += w;
            }
            return (row + 1) * d * 1.1;
          }
          var rr = Math.min(vh(1.4), areas[0].h / (2 * GAP) * 0.85);
          while (rr > 3) {
            var fits = true;
            for (var oi = 0; oi < per.length; oi++) if (per[oi].length && flow(rr, oi) > areas[oi].h + 1) fits = false;
            if (fits) break;
            rr -= 0.5;
          }
          per.forEach(function (list, oi) {
            var ok = q.options[oi].key === q.correct;
            var color = ok ? C.sky : C.ble;
            flow(rr, oi, function (n, x, y, tag, d) {
              labels.push({ text: label(n), x: x + tag * 0.9, y: y + d * 0.3, size: d * 0.85, font: FONT_TITLE, weight: 900, color: color, align: 'right' });
              (groups[n] || []).forEach(function (k, i) {
                T[k] = { x: x + tag + d / 2 + i * d, y: y, r: rr, color: color, group: 'o' + oi, halo: ok };
              });
            });
          });
          return null;
        }

        // Question en cours (ou intro / classement) : les groupes de tablées.
        var answering = data.phase === 'question';
        var answered = 0;
        Object.keys(groups).forEach(function (t) { if (tables[t]) answered++; });
        var top2 = answering
          ? header(F, answered + ' / ' + seatedTables, 'tablées ont répondu')
          : header(F, seatedTables, seatedTables > 1 ? 'tablées en jeu' : 'tablée en jeu');
        var B2 = { x: F.x, y: F.y + top2, w: F.w, h: F.h - top2 };
        var max = 0;
        Object.keys(groups).forEach(function (t) { max = Math.max(max, groups[t].length); });
        var G = tableGrid(B2, islands, max, lblSize * 1.8);
        for (var n = 1; n <= islands; n++) {
          var keys = groups[n] || [];
          var did = answering && !!tables[n];
          var color = !answering ? THEME_COLORS[(n - 1) % THEME_COLORS.length] : did ? C.sky : C.sand;
          var cell = G.cells[n];
          sunflower(keys, cell.cx, cell.cy, G.r, function (k, x, y) {
            T[k] = { x: x, y: y, r: G.r, color: color, group: 't' + n + (did ? '+' : ''), halo: did };
          });
          labels.push({ text: label(n) + (did ? ' ✓' : ''), x: cell.cx, y: cell.ly, size: lblSize, font: FONT_TITLE, weight: 900, color: keys.length ? (did ? C.sky : C.petrol) : C.sand, align: 'center' });
        }
        return null;
      },

      props: function (data, F, T) {
        var islands = islandCount(data);
        var groups = byTable(data.dots);
        var info = data.tables || {};
        var pause = data.pause || 30;
        var lblSize = Math.min(vh(2.3), 24);
        var counts = { writing: 0, paused: 0, idle: 0, validated: 0, second: 0 };
        var states = {};
        Object.keys(groups).forEach(function (t) {
          var i = info[t];
          var has = i && (i.n > 0 || i.constat);
          var st = !has ? 'idle'
            : i.ago !== null && i.ago < pause ? 'writing'
            : i.validated > 0 ? 'validated'
            : 'paused';
          states[t] = st;
          counts[st]++;
          if (i && i.n >= 2) counts.second++;
        });
        var top = header(F, counts.writing, counts.writing > 1 ? 'tablées en train d’écrire' : 'tablée en train d’écrire');
        var legH = Math.min(vh(2.2), 22) * 1.8;
        var B = { x: F.x, y: F.y + top, w: F.w, h: F.h - top - legH };
        var max = 0;
        Object.keys(groups).forEach(function (t) { max = Math.max(max, groups[t].length); });
        var G = tableGrid(B, islands, max, lblSize * 2.9);
        var COLOR = { idle: C.sand, writing: C.terra, paused: C.ble, validated: C.sky };
        for (var n = 1; n <= islands; n++) {
          var keys = groups[n] || [];
          var st = states[n] || 'idle';
          var i = info[n] || {};
          var cell = G.cells[n];
          sunflower(keys, cell.cx, cell.cy, G.r, function (k, x, y, idx) {
            T[k] = { x: x, y: y, r: G.r, color: COLOR[st], group: 't' + n + st, anim: st === 'writing' ? 'type' : st === 'idle' ? 'breathe' : '', idx: idx };
          });
          if (i.n >= 2 && keys.length) {
            labels.push({ kind: 'ring', x: cell.cx, y: cell.cy, r: sunflowerRadius(keys.length, G.r) + G.r * 1.1, color: COLOR[st] });
          }
          labels.push({ text: label(n), x: cell.cx, y: cell.ly - lblSize * 1.05, size: lblSize * 1.1, font: FONT_TITLE, weight: 900, color: keys.length ? C.petrol : C.sand, align: 'center' });
          var sub = !keys.length ? '' : st === 'idle' ? 'pas encore commencé'
            : st === 'writing' ? 'écrit…'
            : st === 'validated' ? 'retenue ✓'
            : 'en pause';
          if (sub && i.n) sub += ' · ' + plural(i.n, 'prop.', 'prop.');
          labels.push({ text: ellipsize(sub, lblSize * 0.8, FONT_TEXT, 500, cell.w * 0.95), x: cell.cx, y: cell.ly, size: lblSize * 0.8, font: FONT_TEXT, weight: 500, color: COLOR[st] === C.sand ? C.muted : COLOR[st], align: 'center' });
        }
        var items = [
          { color: C.terra, text: plural(counts.writing, 'écrit', 'écrivent') },
          { color: C.ble, text: counts.paused + ' en pause (30 s sans écrire)' },
          { color: C.sand, text: counts.idle + ' pas commencé' + (counts.idle > 1 ? 'es' : 'e') }
        ];
        if (counts.validated) items.push({ color: C.sky, text: plural(counts.validated, 'retenue', 'retenues') });
        items.push({ ring: true, color: C.petrol, text: counts.second + ' avec une 2e proposition' });
        legend(F, items);
        return null;
      },

      vote: function (data, F, T) {
        var S = data.statements || 0;
        var bins;
        if (S <= 4) {
          bins = [];
          for (var b = 0; b <= S; b++) bins.push({ min: b, max: b });
        } else {
          bins = [{ min: 0, max: 0 }, { min: 1, max: 1 }, { min: 2, max: 2 }, { min: 3, max: 3 }, { min: 4, max: S - 1 }, { min: S, max: Infinity }];
        }
        bins.forEach(function (bn, i) {
          bn.keys = [];
          bn.name = bn.min === 0 ? 'Pas encore'
            : bn.min === S && S > 0 ? 'Toutes ✓'
            : bn.min === bn.max ? String(bn.min)
            : bn.min + ' à ' + bn.max;
          bn.color = bn.min === 0 ? C.sand : bn.min === S ? C.petrol : mix(C.skyLight, C.sky, i / Math.max(1, bins.length - 2));
        });
        data.dots.forEach(function (d) {
          var n = Math.min(d.n, S);
          for (var i = 0; i < bins.length; i++) if (n >= bins[i].min && n <= bins[i].max) { bins[i].keys.push(d.k); return; }
        });
        var all = S ? bins[bins.length - 1].keys.length : 0;
        var top = S
          ? header(F, all + ' / ' + data.dots.length, 'ont voté sur toutes les propositions')
          : header(F, data.dots.length, 'personnes prêtes à voter');
        var lblSize = Math.min(vh(2.3), 24);
        var B = { x: F.x, y: F.y + top + lblSize * 1.6, w: F.w, h: F.h - top - lblSize * 4.2 };
        var cw = B.w / bins.length;
        var max = 0;
        bins.forEach(function (bn) { max = Math.max(max, bn.keys.length); });
        var r = fitColumns(max, cw * 0.82, B.h, vh(2));
        bins.forEach(function (bn, i) {
          var rect = { x: B.x + cw * i + cw * 0.09, y: B.y, w: cw * 0.82, h: B.h };
          var last = bn.min === S && S > 0;
          var topY = stack(bn.keys, rect, r, function (k, x, y) {
            T[k] = { x: x, y: y, r: r, color: bn.color, group: 'v' + i, halo: last };
          });
          var cx = B.x + cw * (i + 0.5);
          labels.push({ kind: 'count', text: String(bn.keys.length), x: cx, y: topY - lblSize * 0.5, size: lblSize * 1.3, font: FONT_TITLE, weight: 900, color: bn.keys.length ? C.petrol : C.sand, align: 'center' });
          labels.push({ text: bn.name, x: cx, y: B.y + B.h + lblSize * 1.5, size: lblSize, font: FONT_TEXT, weight: 600, color: last ? C.petrol : C.muted, align: 'center' });
        });
        if (S) labels.push({ text: 'propositions votées →', x: B.x + B.w, y: B.y + B.h + lblSize * 2.9, size: lblSize * 0.85, font: FONT_TEXT, weight: 400, color: C.muted, align: 'right' });
        return null;
      }
    };

    /* ---- Résultats : du sable ---------------------------------------------
     * Moteur à part, réservé à « results » (la vue Vote de la projection et
     * son aperçu dans la régie). Chaque vote = une poignée de 14 à 32 grains
     * (nombre tiré de la clé du votant : stable d'une relecture à l'autre).
     *
     *  - arrivée : les grains tombent du ciel, accélérés par la gravité, et
     *    s'arrêtent net à leur place dans le tas — pas de rebond. Le bas du
     *    tas tombe d'abord, pour que rien ne se pose en l'air ;
     *  - avis qui change : les grains du votant quittent l'ancien tas un par
     *    un, par le haut, glissent en arc bas vers la nouvelle colonne et s'y
     *    posent ; ceux restés au-dessus du trou se tassent par gravité ;
     *  - autre énoncé : l'ancien sable s'écoule par le bas, le nouveau tombe.
     *
     * Les positions dans le tas : un pavage hexagonal serré, rangée par
     * rangée depuis le fond, l'ordre des cases mélangé dans chaque rangée pour
     * que le haut du tas reste irrégulier. Un grain arrivé après les autres va
     * en haut de sa colonne. */
    var SAND_MIN = 14, SAND_SPAN = 19;           // 14 à 32 grains par vote
    var grains = Object.create(null);           // id -> grain
    var sandCols = [[], [], [], [], []];         // ids par colonne, du fond vers le haut
    var sandVoter = Object.create(null);         // clé du votant -> colonne
    var sandStatement = null;
    var sandR = 3;
    var sandPalette = VOTE_COLORS.map(function (c) {
      // Quatre nuances par couleur : du sable, pas des pastilles.
      return [mix(c, '#000000', 0.10), c, mix(c, '#FFFFFF', 0.12), mix(c, '#FFFFFF', 0.24)];
    });
    var sandLast = 0;

    function grainCount(k) { return SAND_MIN + Math.floor(hash(k + 'n') * SAND_SPAN * 0.9999); }
    function sandGravity() { return H * 2.4; }   // px/s² : ~1 s pour traverser l'écran

    function sandDrain(g, now, delay) {
      g.mode = 'drain';
      g.at = now + delay;
      g.vy = Math.max(0, g.vy || 0);
    }

    function sandDrainAll(now) {
      Object.keys(grains).forEach(function (id) {
        var g = grains[id];
        if (g.mode !== 'drain') sandDrain(g, now, hash(id + 'd') * 500);
      });
      sandCols = [[], [], [], [], []];
      sandVoter = Object.create(null);
    }

    var SAND_SPACING = 0.96;                    // grains presque jointifs

    // Plus grand grain qui fait tenir la colonne la plus pleine.
    function sandFit(maxN, w, h, maxR) {
      var lo = 0.6, hi = Math.max(0.8, maxR);
      for (var it = 0; it < 22; it++) {
        var r = (lo + hi) / 2, d = 2 * r * SAND_SPACING;
        var per = Math.max(1, Math.floor((w - d / 2) / d));
        var rows = Math.ceil(Math.max(1, maxN) / per);
        if ((rows - 1) * d * 0.866 + 2 * r <= h) lo = r; else hi = r;
      }
      return lo;
    }

    function sandPack(ids, rect, r) {
      var d = 2 * r * SAND_SPACING;
      var per = Math.max(1, Math.floor((rect.w - d / 2) / d));
      var stride = [7, 11, 13, 17, 19, 23].filter(function (p) { return per % p !== 0; })[0] || 1;
      var x0 = rect.x + (rect.w - per * d) / 2;
      ids.forEach(function (id, n) {
        var g = grains[id];
        var row = Math.floor(n / per), slot = n % per;
        var cell = per > 1 ? (slot * stride + row * 5) % per : 0;
        g.tx = x0 + cell * d + d / 2 + (row % 2 ? d / 4 : -d / 4) + (hash(id + 'x') - 0.5) * r * 0.5;
        g.ty = rect.y + rect.h - r - row * d * 0.866 + (hash(id + 'y') - 0.5) * r * 0.3;
        g.n = n;
      });
    }

    function sandLayout(data, cols) {
      var now = performance.now();
      if (!cols || cols.length !== 5) { sandDrainAll(now); return; }
      var stmt = data.statement || '';
      var fresh = stmt !== sandStatement;
      if (fresh) { sandDrainAll(now); sandStatement = stmt; }

      var want = Object.create(null);
      (data.dots || []).forEach(function (d) {
        var i = VOTE_INDEX[d.v];
        if (i !== undefined) want[d.k] = i;
      });

      function idsOf(k) {
        var out = [];
        for (var i = 0, n = grainCount(k); i < n; i++) out.push(k + '#' + i);
        return out;
      }
      function pull(col, ids) {
        var drop = Object.create(null);
        ids.forEach(function (id) { drop[id] = true; });
        sandCols[col] = sandCols[col].filter(function (id) { return !drop[id]; });
      }

      // Votes retirés (« passer », ou vote supprimé) : le sable s'écoule.
      Object.keys(sandVoter).forEach(function (k) {
        if (want[k] !== undefined) return;
        var ids = idsOf(k);
        pull(sandVoter[k], ids);
        ids.forEach(function (id) { if (grains[id]) sandDrain(grains[id], now, hash(id + 'd') * 400); });
        delete sandVoter[k];
      });

      // Avis qui changent : départ par le haut de l'ancien tas, un grain après l'autre.
      var arrivals = [[], [], [], [], []];
      Object.keys(want).forEach(function (k) {
        var c = want[k], old = sandVoter[k];
        if (old === undefined || old === c) return;
        var ids = idsOf(k);
        pull(old, ids);
        ids.sort(function (a, b) { return grains[a].y - grains[b].y; });
        ids.forEach(function (id, i) {
          var g = grains[id];
          g.mode = 'hold';
          g.at = now + i * 55 + hash(id + 's') * 60;
          g.toCol = c;
        });
        arrivals[c] = arrivals[c].concat(ids);
        sandVoter[k] = c;
      });

      // Nouveaux votes : des grains au-dessus de l'écran.
      var born = [[], [], [], [], []];
      Object.keys(want).forEach(function (k) {
        if (sandVoter[k] !== undefined) return;
        var c = want[k];
        idsOf(k).forEach(function (id) {
          grains[id] = {
            id: id, col: c, from: c, x: 0, y: 0, vy: 0, tx: 0, ty: 0, n: 0,
            size: 0.78 + hash(id + 'r') * 0.4, shade: Math.floor(hash(id + 'c') * 4 * 0.9999),
            mode: 'sky', at: 0
          };
          born[c].push(id);
        });
        sandVoter[k] = c;
      });
      born.forEach(function (ids, c) {
        // Premier affichage : les votants se mêlent dans le tas. Ensuite, un
        // nouveau vote se pose en haut, d'un seul tenant.
        if (fresh) ids.sort(function (a, b) { return hash(a + 'o') - hash(b + 'o'); });
        sandCols[c] = sandCols[c].concat(ids);
      });
      arrivals.forEach(function (ids, c) { sandCols[c] = sandCols[c].concat(ids); });

      // Géométrie : un même grain pour toutes les colonnes.
      var rects = cols.map(function (c) { return { x: c.x + c.w * 0.06, y: c.y, w: c.w * 0.88, h: c.h }; });
      var max = 0;
      sandCols.forEach(function (l) { max = Math.max(max, l.length); });
      sandR = sandFit(max, rects[0].w, rects[0].h * 0.96, vh(0.7));
      sandCols.forEach(function (ids, c) { sandPack(ids, rects[c], sandR); });

      // Départs dans le ciel : le bas du tas tombe d'abord.
      born.forEach(function (ids, c) {
        var len = sandCols[c].length || 1;
        ids.forEach(function (id, i) {
          var g = grains[id];
          g.x = g.tx + (hash(id + 'h') - 0.5) * sandR * 6;
          g.y = -sandR * 2 - hash(id + 'v') * H * 0.12;
          g.at = fresh
            ? now + (g.n / len) * 2400 + hash(id + 'w') * 300
            : now + i * 28 + hash(id + 'w') * 80;
        });
      });

      if (!running && visible) { running = true; global.requestAnimationFrame(frame); }
    }

    function sandStep(now) {
      var dt = Math.min(0.05, Math.max(0, (now - (sandLast || now)) / 1000));
      sandLast = now;
      var G = sandGravity(), vmax = H * 1.6;
      var ids = Object.keys(grains);
      if (!ids.length) return;
      var batches = Object.create(null);
      function put(color, g) { (batches[color] = batches[color] || []).push(g); }

      ids.forEach(function (id) {
        var g = grains[id];
        if (g.mode === 'sky' || g.mode === 'fall') {
          if (now < g.at) return;                       // pas encore lâché
          g.mode = 'fall';
          g.vy = Math.min(vmax, g.vy + G * dt);
          g.y += g.vy * dt;
          g.x += (g.tx - g.x) * Math.min(1, dt * 5);
          if (g.y >= g.ty) { g.y = g.ty; g.vy = 0; g.mode = 'rest'; }   // posé, net
        } else if (g.mode === 'rest') {
          g.x += (g.tx - g.x) * Math.min(1, dt * 4);
          if (g.ty > g.y + 0.5) { g.mode = 'fall'; g.vy = 0; g.at = 0; }   // un trou dessous : il se tasse
          else g.y += (g.ty - g.y) * Math.min(1, dt * 6);
        } else if (g.mode === 'hold') {
          if (now >= g.at) {
            // Arc bas : on monte juste au-dessus du plus haut des deux points,
            // puis la gravité ramène le grain pile sur sa place.
            var x0 = g.x, y0 = g.y, x1 = g.tx, y1 = g.ty;
            var yA = Math.min(y0, y1) - (H * 0.025 + sandR * 3);
            var T = 0.7 + Math.min(1, Math.abs(x1 - x0) / W) * 1.1;
            var a = Math.sqrt(y0 - yA), b = Math.sqrt(y1 - yA);
            var tu = T * a / (a + b);
            var gg = 2 * (y1 - yA) / Math.pow(T - tu, 2);
            g.fly = { x0: x0, x1: x1, yA: yA, tu: tu, T: T, g: gg, t0: now };
            g.from = g.col; g.col = g.toCol;
            g.mode = 'fly';
          }
        } else if (g.mode === 'fly') {
          var f = g.fly, t = (now - f.t0) / 1000;
          if (t >= f.T) {
            g.x = f.x1; g.y = f.yA + f.g * Math.pow(f.T - f.tu, 2) / 2;
            g.mode = 'rest'; g.vy = 0; g.from = g.col;
          } else {
            g.x = f.x0 + (f.x1 - f.x0) * (t / f.T);
            g.y = f.yA + f.g * Math.pow(t - f.tu, 2) / 2;
          }
        } else if (g.mode === 'drain') {
          if (now >= g.at) {
            g.vy = Math.min(vmax, g.vy + G * dt);
            g.y += g.vy * dt;
            if (g.y > H + sandR * 4) { delete grains[id]; return; }
          }
        }

        if (g.y < -sandR * 2) return;                  // encore hors de l'écran
        var color;
        if (g.mode === 'fly' && g.from !== g.col) {
          // Le grain garde sa couleur en glissant et prend la nouvelle en
          // fin de course (un mélange à mi-chemin donnerait du gris).
          var p = (now - g.fly.t0) / 1000 / g.fly.T;
          var q = Math.round(Math.max(0, Math.min(1, (p - 0.65) / 0.35)) * 5) / 5;
          color = mix(VOTE_COLORS[g.from], VOTE_COLORS[g.col], q);
        } else {
          color = sandPalette[g.col][g.shade];
        }
        put(color, g);
      });

      Object.keys(batches).forEach(function (color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        batches[color].forEach(function (g) {
          var rr = sandR * g.size;
          ctx.moveTo(g.x + rr, g.y);
          ctx.arc(g.x, g.y, rr, 0, Math.PI * 2);
        });
        ctx.fill();
      });
    }

    function sandClear() {
      grains = Object.create(null);
      sandCols = [[], [], [], [], []];
      sandVoter = Object.create(null);
      sandStatement = null;
      sandLast = 0;
    }

    function layout() {
      if (!spec || !spec.data) return;
      var data = spec.data;
      var fn = LAYOUTS[data.mode];
      labels = [];
      var T = {};
      var spawn = fn && spec.field && spec.field.h > 40
        ? fn(data, spec.field, T, spec.columns)
        : null;

      if (data.mode !== mode) { labelAlpha = 0; }
      var changedMode = data.mode !== mode;
      mode = data.mode;

      // Résultats : le sable prend le relais, les points d'avant s'effacent.
      if (mode === 'results') sandLayout(data, spec.columns);
      else if (changedMode) sandDrainAll(performance.now());

      // Points qui partent : ils rapetissent. Si le mode a changé, ils
      // serviront de point de départ aux nouveaux (même nuage, autre ordre).
      var leaving = [];
      order.forEach(function (k) {
        if (!T[k]) { dots[k].ts = 0; leaving.push(dots[k]); }
      });

      var now = performance.now();
      Object.keys(T).forEach(function (k) {
        var t = T[k];
        var d = dots[k];
        if (!d) {
          var from = changedMode && leaving.length ? leaving.shift() : null;
          var start = from ? { x: from.x, y: from.y }
            : spawn ? spawn(k) : { x: t.x, y: t.y };
          d = dots[k] = {
            k: k, x: start.x, y: start.y, vx: 0, vy: 0,
            s: from ? from.s : spawn ? 1 : 0, vs: 0, ts: 1,
            r: t.r, col: hexToRgb(from ? rgbToHex(from.col) : t.color),
            phase: hash(k + 'p') * Math.PI * 2, group: t.group, born: now,
            landed: !spawn && !from
          };
          if (from) { from.ts = 0; from.s = 0; }   // le relais remplace l'ancien
          order.push(k);
          if (!from && !changedMode && mode !== 'results') d.ripple = true;
        } else if (d.group !== t.group && d.ts > 0) {
          d.vy -= Math.min(16, t.r * 1.1);   // petit saut quand on change de case
        }
        d.ts = 1;
        d.tx = t.x; d.ty = t.y; d.tr = t.r;
        d.tcol = hexToRgb(t.color);
        d.anim = t.anim || '';
        d.idx = t.idx || 0;
        d.halo = !!t.halo;
        d.group = t.group;
      });

      if (!running && visible) { running = true; global.requestAnimationFrame(frame); }
    }

    function rgbToHex(c) {
      return '#' + c.map(function (v) {
        var x = Math.round(v).toString(16);
        return x.length < 2 ? '0' + x : x;
      }).join('');
    }

    function frame(now) {
      if (!visible) { running = false; return; }
      var t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      labelAlpha = Math.min(1, labelAlpha + 0.04);

      // Repères (lignes, cadres, cercles) sous les points, textes au-dessus.
      ctx.globalAlpha = labelAlpha;
      labels.forEach(function (l) {
        if (l.kind === 'line') {
          ctx.strokeStyle = l.color; ctx.lineWidth = l.w || 1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        } else if (l.kind === 'box') {
          roundRect(l.x, l.y, l.w, l.h, 10);
          if (l.fill) { ctx.fillStyle = l.color; ctx.globalAlpha = labelAlpha * 0.14; ctx.fill(); ctx.globalAlpha = labelAlpha; }
          ctx.strokeStyle = l.color; ctx.lineWidth = l.fill ? 3 : 1.5; ctx.stroke();
        } else if (l.kind === 'rect') {
          ctx.fillStyle = l.color; ctx.globalAlpha = labelAlpha * 0.1;
          roundRect(l.x, l.y, l.w, l.h, 14); ctx.fill();
          ctx.globalAlpha = labelAlpha;
        } else if (l.kind === 'ring') {
          ctx.strokeStyle = l.color; ctx.lineWidth = 2;
          ctx.setLineDash([Math.max(2, Math.min(7, l.r * 0.3)), Math.max(2, Math.min(7, l.r * 0.3))]);
          ctx.lineDashOffset = -t * 12;               // il tourne doucement
          ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
      });
      ctx.globalAlpha = 1;

      var alive = [];
      order.forEach(function (k) {
        var d = dots[k];
        // Ressort amorti : on dépasse un peu la cible et on revient — c'est
        // ce qui rend le mouvement joueur sans être nerveux.
        d.vx = (d.vx + (d.tx - d.x) * 0.06) * 0.8;
        d.vy = (d.vy + (d.ty - d.y) * 0.06) * 0.8;
        d.x += d.vx; d.y += d.vy;
        d.vs = (d.vs + (d.ts - d.s) * 0.09) * 0.74;
        d.s = Math.max(0, d.s + d.vs);
        d.r += (d.tr - d.r) * 0.1;
        for (var i = 0; i < 3; i++) d.col[i] += (d.tcol[i] - d.col[i]) * 0.08;

        if (d.ts === 0 && d.s < 0.03) { delete dots[k]; return; }
        alive.push(k);

        if (d.ripple && Math.abs(d.tx - d.x) < 2 && Math.abs(d.ty - d.y) < 2 && d.s > 0.8) {
          d.ripple = false;
          ripples.push({ x: d.tx, y: d.ty, r: d.r, t: now, col: rgbToHex(d.col) });
        }

        var dx = 0, dy = 0, rr = d.r * d.s;
        if (d.anim === 'type') {
          // « … » de quelqu'un qui écrit : une vague qui traverse la tablée.
          dy = -Math.max(0, Math.sin(t * 6 - d.idx * 0.7)) * d.r * 0.7;
        } else if (d.anim === 'breathe') {
          rr *= 1 + 0.06 * Math.sin(t * 1.6 + d.phase);
        } else {
          rr *= 1 + 0.025 * Math.sin(t * 1.2 + d.phase);
        }
        var fill = rgbToHex(d.col);
        if (d.halo) {
          ctx.globalAlpha = 0.18 + 0.06 * Math.sin(t * 2 + d.phase);
          ctx.fillStyle = fill;
          ctx.beginPath(); ctx.arc(d.x + dx, d.y + dy, rr * 1.45, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.arc(d.x + dx, d.y + dy, Math.max(0, rr), 0, Math.PI * 2); ctx.fill();
      });
      order = alive;

      sandStep(now);

      ripples = ripples.filter(function (p) {
        var age = (now - p.t) / 900;
        if (age >= 1) return false;
        ctx.strokeStyle = p.col;
        ctx.globalAlpha = (1 - age) * 0.6;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.2 + age * 3), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        return true;
      });

      ctx.globalAlpha = labelAlpha;
      labels.forEach(function (l) {
        if (l.kind === 'dot') {
          ctx.fillStyle = l.color;
          ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
          return;
        }
        if (l.kind && l.kind !== 'count') return;
        ctx.font = (l.weight || 400) + ' ' + (l.scaled ? l.size : l.size * TS) + 'px ' + l.font;
        ctx.fillStyle = l.color;
        ctx.textAlign = l.align || 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(l.text, l.x, l.y);
      });
      ctx.globalAlpha = 1;

      global.requestAnimationFrame(frame);
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    return {
      /* spec : { data (réponse de l'API), field {x,y,w,h} en px CSS,
       *         columns [{x,y,w,h}×5] pour « results », refresh() optionnel
       *         rappelé au redimensionnement pour recalculer field } */
      show: function (s) {
        spec = s;
        if (!visible) {
          visible = true;
          canvas.hidden = false;
        }
        layout();
      },
      hide: function () {
        if (!visible) return;
        visible = false;
        canvas.hidden = true;
        dots = Object.create(null);
        order = [];
        ripples = [];
        sandClear();
        mode = null;
        spec = null;
      },
      get visible() { return visible; }
    };
  }

  global.Dots = { create: create };
})(window);
