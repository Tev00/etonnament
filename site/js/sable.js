/* Résultats en sable, comme sur la projection des soirées : chaque personne est une poignée
 * de 14 à 32 grains. <canvas class="sable" data-votes="a,b,c,d,e" data-cle="id"> — les cinq
 * nombres vont de « pas du tout d'accord » à « tout à fait d'accord ». Les grains tombent quand
 * le graphique arrive à l'écran (sans rebond), puis restent posés. */
(function () {
  var canvases = Array.prototype.slice.call(document.querySelectorAll('canvas.sable'));
  if (!canvases.length) return;

  function hex(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, t) {
    var A = hex(a), B = hex(b);
    return '#' + A.map(function (v, i) { var x = Math.round(v + (B[i] - v) * t).toString(16); return x.length < 2 ? '0' + x : x; }).join('');
  }
  var TERRA = '#9a3e2c', SKY = '#419abf', SAND = '#D9CBB8';
  var COLORS = [TERRA, mix(TERRA, '#ffffff', 0.45), SAND, mix(SKY, '#ffffff', 0.45), SKY];
  var PALETTE = COLORS.map(function (c) { return [mix(c, '#000000', 0.10), c, mix(c, '#ffffff', 0.12), mix(c, '#ffffff', 0.24)]; });
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function setup(cv) {
    var votes = (cv.getAttribute('data-votes') || '').split(',').map(function (x) { return parseInt(x, 10) || 0; });
    var key = cv.getAttribute('data-cle') || 'x';
    var cols = votes.map(function (n, c) {
      var ids = [];
      for (var j = 0; j < n; j++) {
        var k = key + ':' + c + ':' + j, count = 14 + Math.floor(hash(k + 'n') * 19 * 0.9999);
        for (var g = 0; g < count; g++) ids.push(k + '#' + g);
      }
      return ids.sort(function (a, b) { return hash(a + 'o') - hash(b + 'o'); });   // les poignées se mêlent dans le tas
    });
    return { cv: cv, cols: cols, grains: [], started: false, done: false };
  }

  function layout(s) {
    var cv = s.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return false;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    s.dpr = dpr; s.W = W; s.H = H;
    var gap = W * 0.035, colW = (W - 4 * gap) / 5, inner = colW * 0.9;
    var maxN = Math.max.apply(null, s.cols.map(function (l) { return l.length; }).concat([1]));
    var lo = 0.4, hi = Math.max(0.8, H * 0.03);
    for (var it = 0; it < 22; it++) {                 // plus grand grain qui fait tenir la colonne la plus pleine
      var r = (lo + hi) / 2, d = 2 * r * 0.96, per = Math.max(1, Math.floor((inner - d / 2) / d));
      if ((Math.ceil(maxN / per) - 1) * d * 0.866 + 2 * r <= H * 0.97) lo = r; else hi = r;
    }
    var R = lo, D = 2 * R * 0.96, PER = Math.max(1, Math.floor((inner - D / 2) / D));
    var stride = [7, 11, 13, 17, 19, 23].filter(function (p) { return PER % p !== 0; })[0] || 1;
    s.r = R; s.grains = [];
    s.cols.forEach(function (ids, c) {
      var x0 = c * (colW + gap) + (colW - PER * D) / 2;
      ids.forEach(function (id, n) {
        var row = Math.floor(n / PER), slot = n % PER, cell = PER > 1 ? (slot * stride + row * 5) % PER : 0;
        var tx = x0 + cell * D + D / 2 + (row % 2 ? D / 4 : -D / 4) + (hash(id + 'x') - 0.5) * R * 0.5;
        var ty = H - R - row * D * 0.866 + (hash(id + 'y') - 0.5) * R * 0.3;
        s.grains.push({
          tx: tx, ty: ty, x: tx + (hash(id + 'h') - 0.5) * R * 6, y: -R * 2 - hash(id + 'v') * H * 0.25, vy: 0,
          at: (n / Math.max(1, ids.length)) * 900 + hash(id + 'w') * 250,
          size: R * (0.78 + hash(id + 'r') * 0.4), color: PALETTE[c][Math.floor(hash(id + 'c') * 4 * 0.9999)], landed: false
        });
      });
    });
    return true;
  }

  function draw(s, now) {
    var ctx = s.cv.getContext('2d'), batches = {};
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.W, s.H);
    var G = s.H * 4, busy = false, dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 0;
    s.last = now;
    s.grains.forEach(function (g) {
      if (!s.done && !g.landed) {
        if (now - s.t0 >= g.at) {
          g.vy += G * dt; g.y += g.vy * dt; g.x += (g.tx - g.x) * Math.min(1, dt * 6);
          if (g.y >= g.ty) { g.y = g.ty; g.x = g.tx; g.landed = true; }      // posé, sans rebond
        }
        if (!g.landed) busy = true;
      }
      var x = s.done ? g.tx : g.x, y = s.done ? g.ty : g.y;
      if (y < -s.r * 2) return;
      (batches[g.color] = batches[g.color] || []).push(x, y, g.size);
    });
    Object.keys(batches).forEach(function (c) {
      var b = batches[c]; ctx.fillStyle = c; ctx.beginPath();
      for (var i = 0; i < b.length; i += 3) { ctx.moveTo(b[i] + b[i + 2], b[i + 1]); ctx.arc(b[i], b[i + 1], b[i + 2], 0, Math.PI * 2); }
      ctx.fill();
    });
    return busy;
  }

  function play(s) {
    if (s.started) return;
    s.started = true;
    if (!layout(s)) { s.started = false; return; }
    if (reduced) { s.done = true; draw(s, 0); return; }
    s.t0 = performance.now(); s.last = 0;
    (function frame(now) { if (draw(s, now)) requestAnimationFrame(frame); else { s.done = true; draw(s, now); } })(s.t0);
  }

  var states = canvases.map(setup);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var s = states[canvases.indexOf(e.target)];
        io.unobserve(e.target); play(s);
      });
    }, { threshold: 0.35 });
    canvases.forEach(function (c) { io.observe(c); });
  } else states.forEach(play);

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { states.forEach(function (s) { if (s.started && layout(s)) { s.done = true; draw(s, 0); } }); }, 150);
  });
})();
