/* Étonnamment d’accord — comportements communs à toutes les pages (menu, en-tête, intro de l’accueil, cadres). */
(function () {
    var y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();
    /* [data-reveal] : la classe « vu » est ajoutée quand l'élément entre à l'écran (anime le thermomètre…). */
    (function () {
      var els = document.querySelectorAll("[data-reveal]");
      if (!els.length) return;
      if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("vu"); }); return; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("vu"); io.unobserve(e.target); } });
      }, { threshold: 0.35 });
      els.forEach(function (e) { io.observe(e); });
    })();
    /* Mobile menu */
    (function () {
      const btn = document.querySelector(".menu-toggle"), nav = document.getElementById("site-nav");
      if (!btn || !nav) return;
      function set(open) { btn.setAttribute("aria-expanded", open ? "true" : "false"); nav.classList.toggle("is-open", open); }
      btn.addEventListener("click", function () { set(btn.getAttribute("aria-expanded") !== "true"); });
      nav.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    })();
    /* Reveal the header once the hero logo has scrolled out of view */
    (function () {
      const header = document.getElementById("site-header");
      const heroLogo = document.querySelector(".hero .logo");
      if (!header) return;
      if (!heroLogo) { header.classList.add("is-visible"); return; }   // pages without the big logo: header always shown

      if (heroLogo && "IntersectionObserver" in window) {
        const io = new IntersectionObserver(
          (entries) => {
            entries.forEach((e) =>
              header.classList.toggle("is-visible", !e.isIntersecting)
            );
          },
          { threshold: 0 }
        );
        io.observe(heroLogo);
      } else {
        // Fallback: reveal after a bit of scrolling
        const onScroll = () =>
          header.classList.toggle("is-visible", window.scrollY > 240);
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      }
    })();

    /* Hero intro: logo starts vertically centred on screen (alone, 2x),
       then slides up to its resting spot while the text reveals. */
    (function () {
      const hero = document.querySelector(".hero");
      const html = document.documentElement;
      if (!hero) return;
      const logo = hero.querySelector(".logo");
      const text = hero.querySelector(".hero-text");
      const veil = document.querySelector(".intro-veil");
      const hc   = hero.querySelector(".hero-center");
      const reduce = (function(){ try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch(e){ return false; } })();

      if (!logo || !text || reduce) { html.classList.remove("intro-pending"); return; }

      let started = false;
      function run() {
        if (started) return;
        started = true;
        const r = logo.getBoundingClientRect();
        const delta = Math.max(0, window.innerHeight / 2 - (r.top + r.height / 2));
        if (veil) veil.classList.add("show");        // white cover: only the logo shows
        if (hc)   hc.classList.add("lift");          // raise the logo above the veil
        logo.style.transition = "none";
        logo.style.opacity = "0";
        logo.style.transform = "translateY(" + delta + "px) scale(2)";
        text.style.transition = "none";
        text.style.opacity = "0";
        html.classList.remove("intro-pending");
        void logo.offsetWidth;                       // commit initial state

        requestAnimationFrame(function () {
          logo.style.transition = "opacity .45s ease";
          logo.style.opacity = "1";                   // fade the big, centred logo in
          setTimeout(function () {
            logo.style.transition = "transform 1.15s cubic-bezier(.22,.61,.36,1)";
            logo.style.transform = "translateY(0) scale(1)";   // shrink + slide up
            if (veil) veil.classList.remove("show");  // reveal the page as the logo settles
            setTimeout(function () {
              text.style.transition = "opacity .7s ease";
              text.style.opacity = "1";               // text fills the freed space
            }, 320);
            setTimeout(function () { if (hc) hc.classList.remove("lift"); }, 700);
          }, 560);
        });

        // failsafe: never leave the hero mid-animation
        setTimeout(function () {
          logo.style.transform = "translateY(0) scale(1)";
          logo.style.opacity = "1";
          text.style.opacity = "1";
          if (veil) veil.classList.remove("show");
          if (hc) hc.classList.remove("lift");
        }, 3400);
      }

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { requestAnimationFrame(run); });
        setTimeout(run, 1200);   // in case fonts.ready is slow
      } else {
        window.addEventListener("load", run);
      }
    })();

    /* Frames with a data-href on their caption become clickable links.
       Works whether the caption became visible via hover (desktop) or a
       tap that opened it (mobile) — a click/tap on the caption itself
       navigates and doesn't get swallowed by the frame's open/close toggle. */
    (function () {
      const caps = document.querySelectorAll(".org-caption[data-href]");
      caps.forEach(function (cap) {
        cap.setAttribute("role", "link");
        cap.setAttribute("tabindex", "0");
        function go() {
          const href = cap.getAttribute("data-href");
          if (href) window.open(href, "_blank", "noopener");
        }
        cap.addEventListener("click", function (e) {
          e.stopPropagation();
          go();
        });
        cap.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            go();
          }
        });
      });
    })();

    /* Frames with a data-href on the .org-item open that link when the logo/photo
       is clicked. On touch the first tap only opens the caption (see below);
       the link inside the caption then handles the second tap. */
    (function () {
      let touch = false;
      try { touch = matchMedia("(hover: none)").matches; } catch (e) {}
      if (touch) return;
      document.querySelectorAll(".org-item[data-href]").forEach(function (item) {
        const img = item.querySelector("img");
        if (!img) return;
        img.style.cursor = "pointer";
        img.addEventListener("click", function () {
          window.open(item.getAttribute("data-href"), "_blank", "noopener");
        });
      });
    })();

    /* Keep every frame's caption fully on-screen, whatever its position or the
       viewport width — nudges it left/right after it opens if it would overflow. */
    (function () {
      const margin = 10;
      function clampCaption(cap) {
        cap.style.setProperty("--dx", "0px");
        requestAnimationFrame(function () {
          const r = cap.getBoundingClientRect();
          const vw = window.innerWidth;
          let dx = 0;
          if (r.right > vw - margin) dx -= r.right - (vw - margin);
          if (r.left + dx < margin) dx += margin - (r.left + dx);
          cap.style.setProperty("--dx", Math.round(dx) + "px");
        });
      }
      document.querySelectorAll(".org-item").forEach(function (item) {
        const cap = item.querySelector(".org-caption");
        if (!cap) return;
        item.addEventListener("mouseenter", function () { clampCaption(cap); });
        item.addEventListener("mouseleave", function () { cap.style.setProperty("--dx", "0px"); });
        item.addEventListener("click", function () {
          requestAnimationFrame(function () {
            if (item.classList.contains("is-open")) clampCaption(cap);
            else cap.style.setProperty("--dx", "0px");
          });
        });
      });
    })();

    /* Touch devices: tap a frame to toggle its caption (no hover there) */
    (function () {
      const cluster = document.querySelector(".org-cluster");
      if (!cluster) return;
      let touch = false;
      try { touch = matchMedia("(hover: none)").matches; } catch (e) {}
      if (!touch) return;

      const items = Array.from(cluster.querySelectorAll(".org-item"));
      items.forEach(function (it) {
        it.style.cursor = "pointer";
        it.addEventListener("click", function () {
          const open = it.classList.contains("is-open");
          items.forEach(function (o) { o.classList.remove("is-open"); });
          if (!open) it.classList.add("is-open");
        });
      });
      document.addEventListener("click", function (e) {
        if (!e.target.closest(".org-item")) {
          items.forEach(function (o) { o.classList.remove("is-open"); });
        }
      });
    })();

    /* Event cards: build prev/next arrows + position pips for any card with 2+ slides.
       Slides are the <img>s in .tl-track (scroll-snap, so touch users can also swipe). */
    function initCarousels(root) {
      (root || document).querySelectorAll(".tl-carousel").forEach(function (car) {
        if (car.dataset.init) return;
        car.dataset.init = "1";
        const track = car.querySelector(".tl-track");
        const slides = track.querySelectorAll("img");
        if (slides.length < 2) return;
        function nav(cls, label, glyph, dir) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "tl-nav " + cls; b.setAttribute("aria-label", label); b.textContent = glyph;
          b.addEventListener("click", function (e) {
            e.stopPropagation();
            const i = Math.round(track.scrollLeft / track.clientWidth) + dir;
            track.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, i)) * track.clientWidth, behavior: "smooth" });
          });
          car.appendChild(b);
        }
        nav("tl-prev", "Image précédente", "‹", -1);
        nav("tl-next", "Image suivante", "›", 1);
        const pips = document.createElement("div");
        pips.className = "tl-pips";
        slides.forEach(function () { const d = document.createElement("span"); d.className = "tl-pip"; pips.appendChild(d); });
        car.appendChild(pips);
        function sync() {
          const i = Math.round(track.scrollLeft / track.clientWidth);
          pips.childNodes.forEach(function (d, k) { d.classList.toggle("on", k === i); });
        }
        track.addEventListener("scroll", sync, { passive: true });
        sync();
      });
    }
    initCarousels();
})();
