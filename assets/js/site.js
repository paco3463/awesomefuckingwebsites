/* site.js: small things every page shares. */
(() => {
  "use strict";
  // the header gets a dark glass once the page has scrolled. On a page with a film (home, SEO) only while something
  // that scrolls (a section between the films, the footer) is under it, or a film is leaving the screen, so the
  // film stays clear
  const hd = document.querySelector(".hd");
  if (hd) {
    const films = [...document.querySelectorAll(".chapter")];
    const under = films.length ? [...document.querySelectorAll("main > :not(.chapter):not(.sr), .ft")] : [];
    const set = () => hd.classList.toggle("solid", films.length
      ? under.some((el) => { const r = el.getBoundingClientRect(); return r.top < hd.offsetHeight && r.bottom > 0; })
        || films.some((el) => { const r = el.getBoundingClientRect(); return r.bottom < innerHeight - 2 && r.bottom > 0; })
      : scrollY > 8);
    addEventListener("scroll", set, { passive: true }); addEventListener("resize", set); set();
  }

  // mark the current page in the menu
  const here = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".menu a, .ft-nav a").forEach((a) => {
    const p = new URL(a.href, location.href).pathname;
    if (p.length > 1 && here.endsWith(p)) a.setAttribute("aria-current", "page");
  });

  // the work list: the row under the pointer (or keyboard focus) lights up, its picture shows blurred behind the list
  document.querySelectorAll(".work").forEach((sec) => {
    const imgs = sec.querySelectorAll(".work-bg img");
    const rows = sec.querySelectorAll(".rows a");
    const light = (k) => {
      rows.forEach((r) => r.classList.toggle("on", r.dataset.k === k));
      imgs.forEach((i) => i.classList.toggle("on", i.dataset.k === k));
    };
    rows.forEach((r) => {
      r.addEventListener("pointerenter", () => light(r.dataset.k));
      r.addEventListener("focus", () => light(r.dataset.k));
    });
    sec.querySelector(".rows").addEventListener("pointerleave", () => light(null));
  });

  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
