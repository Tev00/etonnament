/* Formulaire de contact → webhook Make (nom, email, message, profil). */
(function () {
    const MAKE_WEBHOOK_URL = "https://hook.eu2.make.com/t7lfylt7lt9e2218zule447umaprunz0";
    const form     = document.getElementById("contact-form");
    if (!form) return;
    /* ?profil=partenaire (liens des boutons) pré-sélectionne le profil */
    try { const p = new URLSearchParams(location.search).get("profil"); if (p && form.profil) form.profil.value = p; } catch (e) {}
    const btn      = document.getElementById("submit-btn");
    const statusEl = document.getElementById("status");

    function setStatus(msg, state) {
      statusEl.textContent = msg;
      if (state) statusEl.setAttribute("data-state", state);
      else statusEl.removeAttribute("data-state");
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      if (!form.checkValidity()) {
        setStatus("Merci de remplir tous les champs requis.", "error");
        form.reportValidity();
        return;
      }
      if (!MAKE_WEBHOOK_URL) {
        setStatus("Le formulaire n'est pas encore connecté (webhook manquant).", "error");
        return;
      }

      const payload = {
        name:    form.name.value.trim(),
        email:   form.email.value.trim(),
        message: form.message.value.trim(),
        profil:  form.profil ? form.profil.value : "",
        submittedAt: new Date().toISOString(),
        source: location.href
      };

      btn.disabled = true;
      setStatus("Envoi en cours…");

      try {
        const res = await fetch(MAKE_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        form.reset();
        setStatus(form.getAttribute("data-merci") || "Merci, votre message a bien été envoyé.", "ok");
      } catch (err) {
        setStatus("Une erreur est survenue. Réessayez dans un instant.", "error");
      } finally {
        btn.disabled = false;
      }
    });
})();
