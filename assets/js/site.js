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

  // the concept clips (a site's opening animation, then its page scrolling): nothing loads until the frames are
  // near the screen, they play only while on it, and the computer and the phone start (and start over) together, so
  // both show the same moment. Each clip ends on its own first frame, so the loop has no jump. With reduced motion
  // or data saver on, the poster (that first frame) stays.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.connection && navigator.connection.saveData);
  if (!calm && "IntersectionObserver" in window) {
    document.querySelectorAll(".devices").forEach((box) => {
      const vids = [...box.querySelectorAll("video[data-src]")];
      if (!vids.length) return;
      let on = false;
      const shown = () => vids.filter((v) => v.offsetParent !== null);     // the computer is hidden on a narrow phone
      const go = () => {
        if (!on) return;
        const s = shown();
        s.forEach((v) => { if (!v.getAttribute("src")) { v.src = v.dataset.src; v.load(); } });
        if (s.some((v) => v.readyState < 3)) return;                         // wait for all, so they start in step
        s.forEach((v) => { if (v.ended) return; const p = v.play(); if (p) p.catch(() => {}); });   // one that is done waits for the rest
      };
      vids.forEach((v) => {
        v.addEventListener("canplay", go); v.addEventListener("seeked", go);
        v.addEventListener("ended", () => {
          const s = shown();
          if (s.every((x) => x.ended)) { s.forEach((x) => { x.currentTime = 0; }); go(); }
        });
      });
      new IntersectionObserver((es) => {
        on = es[es.length - 1].isIntersecting;
        if (on) go(); else vids.forEach((v) => v.pause());
      }, { rootMargin: "200px 0px" }).observe(box);
    });
  }

  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
