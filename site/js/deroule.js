/* Le format : un clic sur une étape affiche son illustration.
 * Bureau : l'illustration est dans la colonne de droite (collante).
 * Mobile : la scène est déplacée juste sous l'étape choisie. */
(function () {
  var boutons = Array.prototype.slice.call(document.querySelectorAll('.bandes .bande'));
  var scene = document.getElementById('scene');
  if (!boutons.length || !scene) return;
  var accueil = scene.parentNode, repere = scene.nextSibling;
  var mobile = window.matchMedia('(max-width: 900px)');

  function placer(btn) {
    if (mobile.matches) {
      var li = btn.parentNode;
      if (scene.parentNode !== li) li.appendChild(scene);
    } else if (scene.parentNode !== accueil) {
      accueil.insertBefore(scene, repere);
    }
  }
  function choisir(btn, defiler) {
    boutons.forEach(function (b) {
      var on = b === btn;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
      var f = document.getElementById(b.getAttribute('aria-controls'));
      if (f) f.hidden = !on;
    });
    placer(btn);
    scene.classList.remove('entre'); void scene.offsetWidth; scene.classList.add('entre');
    if (defiler && mobile.matches) btn.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  boutons.forEach(function (b, i) {
    b.addEventListener('click', function () { choisir(b, true); });
    b.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1;
      if (j >= 0 && j < boutons.length) { e.preventDefault(); boutons[j].focus(); choisir(boutons[j], false); }
    });
  });
  var actif = function () { return boutons.filter(function (b) { return b.classList.contains('is-on'); })[0] || boutons[0]; };
  placer(actif());
  (mobile.addEventListener ? mobile.addEventListener('change', function () { placer(actif()); }) : mobile.addListener(function () { placer(actif()); }));
})();
