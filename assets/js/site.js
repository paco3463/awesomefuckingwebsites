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

  // phones: the five links don't fit beside the logo, so a Menu button opens them over the page (the CSS decides when)
  const nav = hd && hd.querySelector("nav");
  if (nav) {
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "mbtn mono"; btn.innerHTML = "<i></i><span>Menu</span>";
    nav.id = nav.id || "site-menu";
    btn.setAttribute("aria-controls", nav.id); btn.setAttribute("aria-expanded", "false");
    hd.appendChild(btn); hd.classList.add("mb");
    const label = btn.lastChild;
    const open = (on) => {
      hd.classList.toggle("open", on); document.documentElement.classList.toggle("menu-open", on);
      btn.setAttribute("aria-expanded", String(on)); label.textContent = on ? "Close" : "Menu";
      [...document.body.children].forEach((el) => { if (el !== hd && el.tagName !== "SCRIPT") el.inert = on; });   // the page behind waits
      if (on) { const a = nav.querySelector("a"); if (a) a.focus({ preventScroll: true }); }
    };
    btn.addEventListener("click", () => open(!hd.classList.contains("open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) open(false); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && hd.classList.contains("open")) { open(false); btn.focus(); } });
    matchMedia("(min-width:641px)").addEventListener("change", (m) => { if (m.matches && hd.classList.contains("open")) open(false); });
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

  // the concept clips (a site's opening animation, then its page scrolling). They load ahead of the screen: on the home
  // page as soon as the film's first scene is in (film.js says "afw:film"), anywhere once they're within a screen and
  // a half. Each is asked to play as it loads (Safari on a phone only loads a video it has been asked to play), then,
  // off screen, waits on its first frame; they play only while on screen, and the computer and the phone start (and
  // start over) together, so both show the same moment. Each clip ends on its own first frame, so the loop has no
  // jump. "Loading video" shows on the phone until it plays; if the phone won't play it by itself (Low Power Mode) it
  // says "Tap to play", and the first tap anywhere starts them all. Once the clips the film started are in, "afw:clips" lets film.js load
  // its next scene. With reduced motion or data saver on, the poster (that first frame) stays.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.connection && navigator.connection.saveData);
  if (!calm && "IntersectionObserver" in window) {
    const loaders = [], locked = new Set();
    let pending = 0;
    const GESTURES = ["touchend", "click", "keydown"];
    const unlockAll = () => { GESTURES.forEach((e) => removeEventListener(e, unlockAll, true)); const l = [...locked]; locked.clear(); l.forEach((f) => f()); };
    const settled = () => { if (--pending === 0) document.dispatchEvent(new Event("afw:clips")); };
    document.querySelectorAll(".devices").forEach((box) => {
      const vids = [...box.querySelectorAll("video[data-src]")];
      if (!vids.length) return;
      const note = box.querySelector(".wait b");
      let on = false, started = false, refused = false;
      const shown = () => vids.filter((v) => v.offsetParent !== null);     // the computer is hidden on a narrow phone
      box.classList.add("wait-on");
      const unlock = () => {     // inside a tap: play them (which loads them, if they hadn't), then as usual
        if (!refused) return;
        refused = false; started = true; box.classList.remove("tap"); if (note) note.textContent = "Loading video";
        shown().forEach((v) => {
          if (!v.getAttribute("src")) { v.preload = "auto"; v.src = v.dataset.src; }
          v.ok = false;
          const p = v.play();
          const fin = () => { if (!(on && shown().length === 1)) { v.pause(); if (v.currentTime) v.currentTime = 0; } v.ok = true; go(); };
          if (p && p.then) p.then(fin, blocked); else fin();
        });
      };
      const blocked = () => {
        if (refused) return;
        refused = true; box.classList.add("tap"); if (note) note.textContent = "Tap to play";
        if (!locked.size) GESTURES.forEach((e) => addEventListener(e, unlockAll, true));
        locked.add(unlock);
      };
      const start = (v) => {
        v.preload = "auto"; v.src = v.dataset.src; v.ok = false;
        const fin = () => {
          // a lone clip already on screen keeps playing; otherwise back to the first frame, to start with the other
          if (!(on && shown().length === 1)) { v.pause(); if (v.currentTime) v.currentTime = 0; }
          v.ok = true; go();
        };
        const p = v.play();
        if (p && p.then) p.then(fin, blocked); else fin();
      };
      const go = () => {
        if (!started) return;
        const s = shown();
        s.forEach((v) => { if (!v.getAttribute("src")) start(v); });
        if (!on || s.some((v) => !v.ok || v.readyState < 3)) return;          // wait for all, so they start in step
        s.forEach((v) => { if (v.ended || !v.paused) return; const p = v.play(); if (p) p.catch(blocked); });   // one that is done waits for the rest
      };
      const load = (counted) => {
        if (started) return;
        started = true;
        if (counted) shown().forEach((v) => {
          pending++;
          let done = false;
          const one = () => { if (!done) { done = true; settled(); } };
          v.addEventListener("canplaythrough", one, { once: true }); v.addEventListener("error", one, { once: true });
          setTimeout(one, 8000);
        });
        go();
      };
      loaders.push(load);
      vids.forEach((v) => {
        v.addEventListener("canplay", go); v.addEventListener("seeked", go);
        v.addEventListener("playing", () => { if (on) box.classList.remove("wait-on"); });
        v.addEventListener("error", () => box.classList.remove("wait-on"));     // can't be had: the poster, no note
        v.addEventListener("ended", () => {
          const s = shown();
          if (s.every((x) => x.ended)) { s.forEach((x) => { x.currentTime = 0; }); go(); }
        });
      });
      new IntersectionObserver((es) => { if (es[es.length - 1].isIntersecting) load(false); },
        { rootMargin: "150% 0px 150% 0px" }).observe(box);
      new IntersectionObserver((es) => {
        on = es[es.length - 1].isIntersecting;
        if (on) { go(); if (shown().some((v) => !v.paused && v.readyState > 2)) box.classList.remove("wait-on"); }   // really playing
        else vids.forEach((v) => v.pause());
      }, { rootMargin: "120px 0px" }).observe(box);
    });
    // the home film's first scene is in: load the clips now, before the next scene's frames
    document.addEventListener("afw:film", () => loaders.forEach((l) => l(true)), { once: true });
  }

  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
