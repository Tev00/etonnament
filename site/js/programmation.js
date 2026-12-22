/* Frise des rencontres (la manifestation) et carte de France. Les rendez-vous sont écrits dans la page au moment de la construction du site. */
(function () {
    if (!document.querySelector(".tl-stage")) return;
    /* Timeline: date label above each dot; hover (desktop) or tap (touch) opens the
       event card, whose "S'inscrire" button leads to the event's link. */
    (function () {   // no scrollbar: drag the demonstration with the mouse (touch and trackpads scroll natively)
      const sc = document.querySelector(".tl-scroll");
      if (!sc) return;
      let down = false, moved = false, x0 = 0, s0 = 0;
      sc.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = false; x0 = e.clientX; s0 = sc.scrollLeft; });
      window.addEventListener("pointermove", function (e) {
        if (!down) return;
        if (!moved && Math.abs(e.clientX - x0) > 5) { moved = true; sc.classList.add("is-dragging"); }
        if (moved) sc.scrollLeft = s0 - (e.clientX - x0);
      });
      window.addEventListener("pointerup", function () { down = false; setTimeout(function () { sc.classList.remove("is-dragging"); }, 0); });
      sc.addEventListener("click", function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    })();
    /* Bring an event to the middle of the left half of the screen, with an eased slide. */
    let tlAnim = 0;
    function tlCenter(ev, instant) {
      const sc = document.querySelector(".tl-scroll");
      if (!sc || !ev) return;
      const r = ev.getBoundingClientRect(), c = sc.getBoundingClientRect();
      const wide = !window.matchMedia || !matchMedia("(max-width: 800px)").matches;
      const focus = c.left + c.width * (wide ? 0.25 : 0.5);          // middle of the left half (middle of the screen when stacked)
      const max = sc.scrollWidth - sc.clientWidth;
      const to = Math.max(0, Math.min(max, sc.scrollLeft + (r.left + r.width / 2) - focus)), from = sc.scrollLeft;
      cancelAnimationFrame(tlAnim);
      let reduced = false; try { reduced = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
      if (instant || reduced || Math.abs(to - from) < 2) { sc.scrollLeft = to; return; }
      const dur = Math.min(900, 380 + Math.abs(to - from) * 0.45), t0 = performance.now();
      (function step(now) {
        const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        sc.scrollLeft = from + (to - from) * e;
        if (k < 1) tlAnim = requestAnimationFrame(step);
      })(t0);
    }
    let progSelect = function () {}, progLink = function () {};   // set by initProgram
    let progKey = null, progXY = null;
    const FIGS = [[126, 248], [94, 230], [86, 200], [98, 198]];   // the four marchers (natural px); event i always wears figure i mod 4, on the line and on the map
    /* Place the events along the demonstration in proportion to the time between them, never closer than GAP so two dates cannot overlap. */
    function tlSpace(evs) {
      const START = 2.5, PER_DAY = 0.55, GAP = 6.2, MAXSPAN = 90;   // % of the picture's width
      const day = function (ev) { const p = (ev.getAttribute("data-date") || "").split("-").map(Number); return Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1) / 864e5; };
      const ds = evs.map(day);
      if (!ds.length) return;
      const span = Math.max(1, ds[ds.length - 1] - ds[0]), k = Math.min(PER_DAY, MAXSPAN / span);
      let prev = -1e9;
      evs.forEach(function (ev, i) {
        const x = Math.max(START + (ds[i] - ds[0]) * k, prev + GAP); prev = x;
        ev.style.setProperty("--l", x.toFixed(2) + "%"); ev.style.setProperty("--w", "1.4%");
      });
      // the demonstration keeps going to the right (copies of the picture) so the last event can be scrolled all the way to the left half, clear of the map
      const stage = evs[0].parentNode, base = stage.querySelector(".tl-img:not(.tl-rep)");
      stage.querySelectorAll(".tl-rep").forEach(function (n) { n.remove(); });
      const copies = Math.max(1, Math.ceil((prev + 50) / 100)) ;
      for (let c = 1; c < copies + 1 && base; c++) {
        const im = base.cloneNode(false); im.className = "tl-img tl-rep"; im.alt = ""; im.setAttribute("aria-hidden", "true");
        im.style.left = (c * 100) + "%"; stage.insertBefore(im, evs[0]);
      }
    }
    function initTimeline(first) {
      const stage = document.querySelector(".tl-stage");
      if (!stage) return;
      const evs = Array.from(stage.querySelectorAll(".tl-event"));
      tlSpace(evs);
      evs.forEach(function (ev, i) {
        if (ev.dataset.tlInit) return;   // already set up (the list is re-initialised when media arrives)
        ev.dataset.tlInit = "1";
        if (!ev.querySelector(".tl-fig")) {
          const fig = document.createElement("img");
          fig.className = "tl-fig tl-fig-" + (i % 4 + 1); fig.alt = ""; fig.src = "/assets/manifestants/m" + (i % 4 + 1) + ".png";
          ev.querySelector(".tl-hit").after(fig);
        }
        const date = ev.querySelector(".tl-date");
        const dot  = ev.querySelector(".tl-dot");
        if (date && dot) {
          const label = document.createElement("span");
          label.className = "tl-label";
          label.setAttribute("aria-hidden", "true");
          const dm = /^(.*?)\s*(\d{4})$/.exec(date.textContent.trim());   // line 1: day + month, line 2: year
          const l1 = document.createElement("span"); l1.className = "l1"; l1.textContent = dm ? dm[1] : date.textContent;
          label.appendChild(l1);
          if (dm) { const l2 = document.createElement("span"); l2.className = "l2"; l2.textContent = dm[2]; label.appendChild(l2); }
          dot.parentNode.insertBefore(label, dot.nextSibling);
          const end = new Date(ev.getAttribute("data-date") + "T23:59:59");
          if (!isNaN(end) && end < new Date()) {
            ev.classList.add("is-past");
            dot.insertAdjacentHTML("beforeend",
              '<svg class="tl-check" viewBox="0 0 38 30" aria-hidden="true"><path d="M3 17 L13 27 L35 4" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>');
          }
        }
        const hit  = ev.querySelector(".tl-hit");
        if (!hit) return;
        hit.addEventListener("click", function (e) {
          e.stopPropagation();
          progSelect(evs.indexOf(ev), "timeline");
        });
        ev.addEventListener("mouseenter", function () { progLink(ev, true); });
        ev.addEventListener("mouseleave", function () { progLink(ev, false); });
      });
      // First event that isn't past = the next one: glow, open its card, bring it into view.
      const next = evs.find(function (ev) { return !ev.classList.contains("is-past") && !ev.classList.contains("is-discussion"); });   // "en discussion" events are never the next one
      if (next) {
        next.classList.add("is-next");
        function reveal() { tlCenter(next, true); }
        if (first) {
          if (stage.querySelector(".tl-img").complete) reveal();
          else window.addEventListener("load", reveal);
        }
      }
    }

    /* Map of events: one dot per city, built from the timeline's own events.
       Done = all its events are past (green); the city of the next event glows.
       Cities come from the table below, or from lat/lon (data-lat / data-lon) given in the sheet. */
    const CITIES = {
      "paris": [2.35, 48.86], "toulouse": [1.44, 43.60], "rochefort": [-0.96, 45.94], "le mans": [0.20, 48.0],
      "strasbourg": [7.75, 48.58], "lyon": [4.84, 45.76], "marseille": [5.37, 43.30], "bordeaux": [-0.58, 44.84],
      "lille": [3.06, 50.63], "nantes": [-1.55, 47.22], "nice": [7.26, 43.70], "rennes": [-1.68, 48.11],
      "montpellier": [3.88, 43.61], "grenoble": [5.72, 45.19], "dijon": [5.04, 47.32], "reims": [4.03, 49.26],
      "rouen": [1.10, 49.44], "caen": [-0.37, 49.18], "tours": [0.69, 47.39], "angers": [-0.56, 47.47],
      "orleans": [1.91, 47.90], "orléans": [1.91, 47.90], "clermont-ferrand": [3.09, 45.78], "limoges": [1.26, 45.83],
      "poitiers": [0.34, 46.58], "la rochelle": [-1.15, 46.16], "metz": [6.18, 49.12], "nancy": [6.18, 48.69],
      "besancon": [6.02, 47.24], "besançon": [6.02, 47.24], "avignon": [4.81, 43.95], "perpignan": [2.90, 42.70],
      "brest": [-4.49, 48.39], "amiens": [2.30, 49.89], "saint-etienne": [4.39, 45.44], "saint-étienne": [4.39, 45.44],
      "toulon": [5.93, 43.12], "pau": [-0.37, 43.30], "bayonne": [-1.47, 43.49], "ajaccio": [8.74, 41.92], "bastia": [9.45, 42.70],
      "annecy": [6.13, 45.90], "chambery": [5.92, 45.57], "chambéry": [5.92, 45.57], "lorient": [-3.37, 47.75],
      "vannes": [-2.76, 47.66], "quimper": [-4.10, 48.00], "cherbourg": [-1.62, 49.64], "le havre": [0.11, 49.49],
      "nimes": [4.36, 43.84], "nîmes": [4.36, 43.84], "albi": [2.15, 43.93], "agen": [0.62, 44.20], "perigueux": [0.72, 45.18],
      "périgueux": [0.72, 45.18], "bourges": [2.40, 47.08], "troyes": [4.07, 48.30], "colmar": [7.36, 48.08], "mulhouse": [7.34, 47.75]
    };
    const MAP_K = 0.68835, MAP_X0 = -3.51309, MAP_Y0 = -51.08840;
    function mapXY(lon, lat) { return [Math.round(((lon * MAP_K - MAP_X0) * 100 + 20) * 10) / 10, Math.round(((-lat - MAP_Y0) * 100 + 20) * 10) / 10]; }
    function initProgram(first) {
      const map = document.getElementById("ev-map"), panel = document.getElementById("ev-panel"), nav = document.getElementById("ev-nav");
      if (!map || !panel) return;
      const layer = map.querySelector("#ev-cities"), marcher = map.querySelector("#ev-marcher"), figImg = marcher.querySelector("#ev-fig");
      const evs = Array.from(document.querySelectorAll(".tl-event[data-city]"));
      const NS = "http://www.w3.org/2000/svg";
      const reduced = (function () { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } })();
      function esc(t) { return t.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
      const isPast = function (e) { return e.classList.contains("is-past"); };
      const isTalk = function (e) { return e.classList.contains("is-discussion"); };
      const next = evs.find(function (e) { return !isPast(e) && !isTalk(e); });
      layer.textContent = "";
      if (!evs.length) { panel.textContent = ""; return; }

      function cityXY(e) {
        const la = parseFloat(e.getAttribute("data-lat")), lo = parseFloat(e.getAttribute("data-lon"));
        const ll = !isNaN(la) && !isNaN(lo) ? [lo, la] : CITIES[e.getAttribute("data-city").toLowerCase()];
        return ll && !isNaN(ll[0]) && !isNaN(ll[1]) ? mapXY(ll[0], ll[1]) : null;
      }
      const xyOf = evs.map(cityXY);

      // cities
      const cityEl = {};
      evs.forEach(function (e0, k0) {
        const name = e0.getAttribute("data-city"), xy = xyOf[k0]; if (!xy || cityEl[name]) return;
        const list = evs.filter(function (e) { return e.getAttribute("data-city") === name; });
        const g = document.createElementNS(NS, "g");
        g.setAttribute("class", "ev-city"); g.setAttribute("data-city", name);
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", name);
        const left = xy[0] < 560 && name.toLowerCase() !== "paris";
        g.innerHTML = '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="34" fill="transparent"/>' +
          '<circle class="ev-hit" cx="' + xy[0] + '" cy="' + xy[1] + '" r="34"/>' + '<circle class="ev-dot" cx="' + xy[0] + '" cy="' + xy[1] + '" r="17"/>' +
          '<text class="ev-name" x="' + (xy[0] + (left ? -28 : 28)) + '" y="' + (xy[1] + (name.toLowerCase() === "paris" ? -24 : 12)) + '" text-anchor="' + (left ? "end" : "start") + '">' + esc(name) + "</text>";
        if (list.every(isPast)) g.classList.add("is-done");
        if (list.every(isTalk)) g.classList.add("is-discussion");
        if (next && list.indexOf(next) > -1) g.classList.add("is-next");
        function pick() {   // a city selects its next upcoming event, or its last one when all are past
          const up = list.find(function (e) { return !isPast(e) && !isTalk(e); }) || list.find(function (e) { return !isPast(e); });
          select(evs.indexOf(up || list[list.length - 1]), "map");
        }
        g.addEventListener("click", pick);
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
        function target() { return list.find(function (e) { return !isPast(e); }) || list[list.length - 1]; }
        g.addEventListener("mouseenter", function () { link(target(), true); });
        g.addEventListener("mouseleave", function () { link(target(), false); });
        g.addEventListener("focus", function () { link(target(), true); });
        g.addEventListener("blur", function () { link(target(), false); });
        cityEl[name] = g; layer.appendChild(g);
      });
      // hovering a city lights up its dots on the timeline, and the other way round
      function link(ev, on) {   // only that one event and its city (never every event of the city)
        const c = cityEl[ev.getAttribute("data-city")];
        if (c) c.classList.toggle("is-link", on);
        if (!ev.matches(":hover")) ev.classList.toggle("is-link", on);
      }
      progLink = link;

      // the marcher on the map wears the selected event's figure (same one as on the line)
      let raf = 0, lastX = null;
      function place(p) {
        marcher.setAttribute("transform", "translate(" + p[0].toFixed(1) + " " + (p[1] - 16).toFixed(1) + ")");
        if (lastX !== null && Math.abs(p[0] - lastX) > 0.4) marcher.querySelector(".m-flip").setAttribute("transform", p[0] < lastX ? "scale(-1 1)" : "scale(1 1)");
        lastX = p[0];
      }
      function moveTo(target, instant) {
        cancelAnimationFrame(raf);
        if (!progXY || instant || reduced) { progXY = target; place(target); marcher.classList.remove("walking"); return; }
        const from = progXY, dist = Math.hypot(target[0] - from[0], target[1] - from[1]);
        if (dist < 1) return;
        const dur = Math.min(1500, 450 + dist * 1.6), t0 = performance.now();
        marcher.classList.add("walking");
        (function step(now) {
          const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          progXY = [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e]; place(progXY);
          if (k < 1) raf = requestAnimationFrame(step); else marcher.classList.remove("walking");
        })(t0);
      }

      // shared panel
      let sel = -1;
      function renderPanel(i) {
        const ev = evs[i], card = ev.querySelector(".tl-card"), past = isPast(ev);
        const media = Array.from(ev.querySelectorAll(".tl-track > img, .tl-track > video"));
        const pola = past && media.length > 0;
        panel.textContent = "";
        panel.classList.toggle("is-past", past);
        panel.classList.toggle("is-discussion", isTalk(ev));
        panel.classList.toggle("is-pola", pola);
        nav.textContent = ""; nav.classList.toggle("is-past", past); nav.classList.toggle("is-discussion", isTalk(ev));
        const head = nav;
        function step(glyph, label, d) {
          const b = document.createElement("button"); b.type = "button"; b.className = "ev-p-step"; b.textContent = glyph;
          b.setAttribute("aria-label", label); b.disabled = i + d < 0 || i + d >= evs.length;
          b.addEventListener("click", function () { select(i + d, "panel"); }); return b;
        }
        const count = document.createElement("span"); count.className = "ev-p-count"; count.textContent = (i + 1) + " / " + evs.length;
        const tag = document.createElement("span"); tag.className = "ev-p-tag";
        tag.textContent = ev === next ? "Prochain rendez-vous" : past ? "✓ Passé" : isTalk(ev) ? "En discussion" : "À venir";
        head.append(step("‹", "Rendez-vous précédent", -1), count, step("›", "Rendez-vous suivant", 1), tag);
        const dateTxt = (card && card.querySelector(".tl-date") || {}).textContent || "";
        const titleEl = card && card.querySelector(".tl-text strong"), title = titleEl ? titleEl.textContent : ev.getAttribute("data-city");
        const link = card && card.querySelector(".tl-more");
        if (pola) renderPolaroids(ev, media, title, dateTxt, link); else renderFuture(ev, card, dateTxt, title, link, past);
      }
      // upcoming (or past without photos): date band, structured facts, room for the host organisation's logo
      function renderFuture(ev, card, dateTxt, title, link, past) {
        const body = document.createElement("div"), logos = (ev.getAttribute("data-logo") || "").split("|").filter(Boolean), partner = ev.getAttribute("data-partner") || "";
        body.className = "ev-fut-body";
        const h = document.createElement("h3"); h.className = "ev-fut-title"; h.textContent = title; body.appendChild(h);
        const dl = document.createElement("dl"); dl.className = "ev-facts";
        function fact(k, v) { if (!v) return; const d = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = k; dd.textContent = v; d.append(dt, dd); dl.appendChild(d); }
        fact("Date", dateTxt);
        fact("Heure", ev.getAttribute("data-heure"));
        fact("Lieu", ev.getAttribute("data-lieu") || ev.getAttribute("data-city"));
        body.appendChild(dl);
        const paras = card ? Array.from(card.querySelectorAll(".tl-text p")).filter(function (p) { return !p.querySelector("strong"); }) : [];
        if (paras.length) { const d = document.createElement("div"); d.className = "ev-fut-desc"; paras.forEach(function (p) { d.appendChild(p.cloneNode(true)); }); body.appendChild(d); }
        if (logos.length && !past) {
          const row = document.createElement("div"); row.className = "ev-partner";
          const cap = document.createElement("span"); cap.textContent = partner ? "Avec " + partner : "Avec le soutien de"; row.appendChild(cap);
          logos.forEach(function (u) { const im = document.createElement("img"); im.src = u; im.alt = partner ? "Logo " + partner : "Logo de l'organisation partenaire"; row.appendChild(im); });
          body.appendChild(row);
        }
        if (past) { const m = document.createElement("p"); m.className = "ev-over"; m.textContent = "Ce rendez-vous a déjà eu lieu."; body.appendChild(m); }
        else if (link) { const a = link.cloneNode(true); a.classList.add("ev-cta"); body.appendChild(a); }
        const page = ev.getAttribute("data-page");
        if (page) { const a = document.createElement("a"); a.className = "ev-page"; a.href = page; a.textContent = past ? "Voir la soirée →" : "En savoir plus →"; body.appendChild(a); }
        panel.appendChild(body);
      }
      // past with photos/videos: each one is a polaroid sized to its own picture; a click sends the top one to the back, or plays it if it is a video
      function renderPolaroids(ev, media, title, dateTxt, link) {
        const pile = document.createElement("div"); pile.className = "pola-pile"; pile.tabIndex = 0; pile.setAttribute("role", "button");
        pile.setAttribute("aria-label", "Photo suivante (" + media.length + " au total)");
        const ROT = [-3, 5, -6, 4, -5, 6], DX = [0, 7, -8, 5, -4, 9], DY = [0, 5, -3, 6, -6, 2];
        const items = media.map(function (m, k) {
          const isVid = m.tagName === "VIDEO", p = document.createElement("figure");
          p.className = "pola" + (isVid ? " is-video" : ""); p.style.margin = "0";
          const wrap = document.createElement("div"); wrap.className = "pola-media";
          let el;
          const mw = parseInt(m.getAttribute("data-w"), 10), mh = parseInt(m.getAttribute("data-h"), 10);
          if (isVid) { el = document.createElement("video"); el.src = m.getAttribute("src") + "#t=0.1"; el.preload = "metadata"; el.playsInline = true; el.setAttribute("playsinline", ""); el.setAttribute("aria-label", title); }
          else { el = document.createElement("img"); el.src = m.getAttribute("src"); el.alt = title; }
          if (mw && mh) { el.style.aspectRatio = mw + " / " + mh; if (!isVid) { el.width = mw; el.height = mh; } }   // frame has the picture's own proportions before it loads
          wrap.appendChild(el);
          const cap = document.createElement("figcaption"); cap.className = "pola-cap"; cap.textContent = title;
          p.append(wrap, cap); pile.appendChild(p);
          return { p: p, el: el, vid: isVid, k: k };
        });
        let order = items.slice();
        function layout() {
          order.forEach(function (it, d) {
            const k = it.k, f = d === 0 ? 0.3 : 1;
            it.p.style.setProperty("--z", String(100 - d));
            it.p.style.setProperty("--r", (ROT[k % 6] * f) + "deg");
            it.p.style.setProperty("--dx", (DX[k % 6] * f) + "px");
            it.p.style.setProperty("--dy", (DY[k % 6] * f) + "px");
            it.p.classList.toggle("is-top", d === 0);
            it.p.classList.toggle("is-hidden", d > 3);
          });
        }
        function advance() {
          if (order.length < 2) return;
          const top = order[0];
          if (top.vid) { top.el.pause(); top.p.classList.remove("is-playing"); }
          top.p.classList.add("is-flying");
          setTimeout(function () {
            top.p.classList.add("no-trans"); top.p.classList.remove("is-flying");
            order.push(order.shift()); layout();
            void top.p.offsetWidth; top.p.classList.remove("no-trans");
            hint.textContent = counter();
          }, reduced ? 0 : 380);
        }
        function activate() {
          const top = order[0];
          if (top.vid && top.el.paused) {
            const pr = top.el.play(); if (pr && pr.catch) pr.catch(function () {});
            top.p.classList.add("is-playing");
            top.el.onended = function () { top.p.classList.remove("is-playing"); };
          } else advance();
        }
        pile.addEventListener("click", activate);
        pile.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
        function counter() { return media.length > 1 ? (items.indexOf(order[0]) + 1) + " / " + media.length + " · cliquez pour la suite" : ""; }
        const hint = document.createElement("div"); hint.className = "pola-hint"; hint.textContent = counter();
        layout();
        panel.append(pile, hint);
        const foot = document.createElement("div"); foot.className = "pola-foot";
        const dt = document.createElement("span"); dt.textContent = dateTxt; foot.appendChild(dt);
        const page = ev.getAttribute("data-page");
        if (page) { const a = document.createElement("a"); a.className = "tl-more"; a.href = page; a.textContent = "Voir la soirée"; foot.appendChild(a); }
        panel.appendChild(foot);
      }
      function select(i, source) {
        if (i < 0 || i >= evs.length) return;
        sel = i; progKey = evs[i].getAttribute("data-date") + "|" + evs[i].getAttribute("data-city");
        evs.forEach(function (e, k) { e.classList.toggle("is-selected", k === i); });
        const name = evs[i].getAttribute("data-city");
        Object.keys(cityEl).forEach(function (n) { cityEl[n].classList.toggle("is-active", n === name); });
        renderPanel(i);
        const f = FIGS[i % 4], hh = Math.round(f[1] * 0.52), ww = Math.round(f[0] * 0.52);
        figImg.setAttribute("href", "/assets/manifestants/m" + (i % 4 + 1) + ".png");
        figImg.setAttribute("width", ww); figImg.setAttribute("height", hh); figImg.setAttribute("x", -ww / 2); figImg.setAttribute("y", -hh);
        if (xyOf[i]) moveTo(xyOf[i], source === "init");
        tlCenter(evs[i], source === "init");   // every selection slides the chosen date to the middle of the left half
      }
      progSelect = select;
      const keep = progKey ? evs.findIndex(function (e) { return e.getAttribute("data-date") + "|" + e.getAttribute("data-city") === progKey; }) : -1;
      progXY = null;
      select(keep > -1 ? keep : evs.indexOf(next) > -1 ? evs.indexOf(next) : evs.length - 1, "init");
    }
    function initEvents(first) { initTimeline(first); initProgram(first); }
    initEvents(true);
})();
