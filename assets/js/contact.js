/* contact.js: checks the form, then sends it.
   data-endpoint set (a form service URL that takes a POST): the message goes there and the page says thanks.
   data-endpoint empty: the visitor's email app opens with everything filled in, addressed to data-email. */
(() => {
  "use strict";
  const form = document.getElementById("contact-form");
  if (!form) return;
  const note = document.getElementById("form-note");
  const say = (t) => { note.textContent = t; };

  // a link like contact/?need=SEO ticks that box (the SEO page's buttons do)
  const want = new URLSearchParams(location.search).get("need");
  if (want) form.querySelectorAll('input[name="need"]').forEach((el) => { if (el.value.toLowerCase() === want.toLowerCase()) el.checked = true; });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bad = [...form.querySelectorAll("[required]")].find((el) => !el.value.trim() || (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    if (bad) {
      bad.setAttribute("aria-invalid", "true"); bad.focus();
      say(bad.type === "email" ? "That email doesn't look right." : "Please fill in the fields marked *.");
      return;
    }
    const d = new FormData(form);
    const needs = d.getAll("need").join(", ");
    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      say("Sending…");
      try {
        const r = await fetch(endpoint, { method: "POST", body: d, headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error(r.status);
        form.reset(); say("Got it. We'll be in touch soon.");
      } catch (err) {
        say("That didn't go through. Please email us instead.");
      }
      return;
    }
    const body = [
      `Name: ${d.get("name")}`, `Email: ${d.get("email")}`,
      d.get("website") ? `Website or Instagram: ${d.get("website")}` : "",
      needs ? `What I need: ${needs}` : "", d.get("when") ? `Launch: ${d.get("when")}` : "",
      "", d.get("message"),
    ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== "")).join("\n");
    const subject = `New project: ${d.get("name")}`;
    location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    say("Opening your email app with your message…");
  });
})();
