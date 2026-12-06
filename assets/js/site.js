/* site.js: small things every page shares. */
(() => {
  "use strict";
  const home = document.body.classList.contains("home");

  // the header gets a dark glass once the page has scrolled; on home only while a section
  // that scrolls (concepts, the work list, the footer) is under it, so the film stays clear
  const hd = document.querySelector(".hd");
  if (hd) {
    const under = home ? [...document.querySelectorAll(".concepts, .work, .ft")] : [];
    const films = home ? [...document.querySelectorAll(".chapter")] : [];
    const set = () => hd.classList.toggle("solid", home
      ? under.some((el) => { const r = el.getBoundingClientRect(); return r.top < hd.offsetHeight && r.bottom > 0; })
        || films.some((el) => { const r = el.getBoundingClientRect(); return r.bottom < innerHeight - 2 && r.bottom > 0; }) // a film leaving the screen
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
