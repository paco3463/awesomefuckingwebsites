/* film.js: a page film driven by the scroll (the home page and the SEO page).
   A film is chapters of Blender frames (<d|m>/<chapter>-<720|1080>.mp4, a keyframe every 12 frames, so seeking is
   quick both ways). Each chapter's stage sticks while its section scrolls; the scroll position becomes a film time,
   the video seeks to it, and the type fades in and out at the film times in each moment's data-t.
   The page says where its films are and how they are timed in <script type="application/json" id="film">:
     src:  the video path, with {f} (d or m), {ch} (the chapter) and {r} (720 or 1080)
     logo: [from, to] film seconds over which the header logo fades in, or null (the logo is always there)
     ring: {src} on the home page: ring.js draws the ring of letters over chapter A from the hold on
     ch:   per chapter (its data-ch): t0 and frames (where it sits in the film), intro (seconds that play by
           themselves when the page opens, first chapter only), segs [from, to, scroll weight in % of the screen
           height per second of film], veil [["in"|"out", from, to], ...] (the black between chapters)
   No html.scrub (motion turned off, or no JavaScript): the page shows one still per moment instead. */
(() => {
  "use strict";
  const root = document.documentElement;
  if (!root.classList.contains("scrub")) return;

  const FPS = 30;
  const PHONE = matchMedia("(max-aspect-ratio: 4/5)");
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const eOut3 = (u) => 1 - Math.pow(1 - u, 3);

  const cfgEl = document.getElementById("film");
  if (!cfgEl) return;
  const CFG = JSON.parse(cfgEl.textContent);
  const CH = CFG.ch;
  for (const k in CH) {
    const v = CH[k].veil || [];
    CH[k].veil = (t) => v.reduce((m, [kind, a, b]) => Math.max(m, kind === "in" ? 1 - seg(t, a, b) : seg(t, a, b)), 0);
  }

  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;left:0;top:0;width:1px;height:100vh;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);

  const chapters = [];
  document.querySelectorAll(".chapter[data-ch]").forEach((el) => {
    const c = CH[el.dataset.ch];
    if (!c) return;
    Object.assign(c, {
      key: el.dataset.ch, el, box: el.querySelector(".film .box"), poster: el.querySelector(".poster"),
      dur: c.frames / FPS, last: c.t0 + (c.frames - 1) / FPS, cur: null, video: null, fmt: null, D: 0, top: 0,
      moments: [...el.querySelectorAll(".moment")].map((m) => ({ el: m, t: m.dataset.t.split(" ").map(Number), a: -1, k: -1 })),
    });
    chapters.push(c);
  });
  const A = chapters[0];
  if (!A) return;
  let intro = "pending";            // pending → playing (or stepping) → done
  let introT = 0, vh = 0, lastW = 0, lastH = 0;
  let blocked = false;              // the browser refused to play without a tap (iPhone Low Power Mode, data savers)
  // for ring.js (the home page's ring of letters, drawn over chapter A)
  window.AFW_FILM = { A, cfg: CFG, intro: () => intro };

  // ------------------------------------------------------------ layout: chapter lengths from the scroll weights
  function layout() {
    vh = probe.offsetHeight || innerHeight;
    for (const c of chapters) {
      c.D = c.segs.reduce((s, [a, b, w]) => s + (b - a) * w / 100 * vh, 0);
      c.el.style.setProperty("--len", Math.round(c.D + vh) + "px");
    }
    for (const c of chapters) c.top = c.el.getBoundingClientRect().top + scrollY;
    lastW = innerWidth; lastH = vh;
  }
  function timeAt(c, y) {
    let px = clamp(y - c.top, 0, c.D);
    for (const [a, b, w] of c.segs) {
      const L = (b - a) * w / 100 * vh;
      if (px <= L) return a + (L ? px / L : 0) * (b - a);
      px -= L;
    }
    return c.segs[c.segs.length - 1][1];
  }
  function pxAt(c, t) {
    let px = 0;
    for (const [a, b, w] of c.segs) {
      const L = (b - a) * w / 100 * vh;
      if (t <= b) return c.top + px + seg(t, a, b) * L;
      px += L;
    }
    return c.top + c.D;
  }

  // ------------------------------------------------------------ the videos
  const fmt = () => (PHONE.matches ? "m" : "d");
  function src(c) {
    const f = fmt(), saveData = navigator.connection && navigator.connection.saveData;
    const big = f === "d" && innerWidth * Math.min(devicePixelRatio || 1, 2) >= 1700 && !saveData;
    return CFG.src.replace("{f}", f).replace("{ch}", c.key).replace("{r}", big ? "1080" : "720");
  }
  function attach(c) {
    if (c.video && c.fmt === fmt()) return;
    if (c.video) { c.video.remove(); c.video = null; }
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("disableremoteplayback", "");
    v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    v.src = src(c);
    c.fmt = fmt(); c.video = v; c.ready = false;
    // the first frame is in: the poster goes. (Safari on a phone may say so only once the video plays, so listen for
    // every sign of it.)
    const EV = ["loadeddata", "canplay", "playing", "seeked", "timeupdate"];
    const ok = () => {
      if (c.video !== v || c.ready || v.readyState < 2) return;
      c.ready = true;
      EV.forEach((e) => v.removeEventListener(e, ok));
      if (c.poster) c.poster.classList.add("gone");
      if (c === A && intro === "pending") startIntro();
      kick();
    };
    EV.forEach((e) => v.addEventListener(e, ok));
    if (c.poster) c.box.insertBefore(v, c.poster); else c.box.appendChild(v);
    // Safari on a phone loads a muted inline video only once it has been played. So every film plays as soon as it is
    // on the page: chapter A plays its intro (it never waits for data that would never come), the others play for a
    // moment and stop.
    if (c === A && intro === "pending") startIntro(); else prime(c);
  }
  function prime(c) {
    const v = c.video, p = v.play();
    if (p && p.then) p.then(() => { if (!(c === A && intro === "playing")) v.pause(); kick(); }, refused);
  }

  // no autoplay: the films wait for the first tap, click or key, then load (and the intro plays, if it hasn't yet)
  const GESTURES = ["touchend", "pointerup", "click", "keydown"];
  function refused() {
    if (blocked) return;
    blocked = true;
    GESTURES.forEach((e) => addEventListener(e, unlock, { capture: true, passive: true }));
  }
  function unlock() {
    if (!blocked) return;
    blocked = false;
    GESTURES.forEach((e) => removeEventListener(e, unlock, { capture: true }));
    for (const c of chapters) {
      if (!c.video) continue;
      if (c === A && intro === "pending") startIntro();
      else if (!c.ready) prime(c);
    }
    kick();
  }

  // chapter A opens by itself: the letters fly in and form the ring, then the scroll takes over
  function startIntro() {
    const v = A.video;
    if (intro !== "pending" || document.hidden || !v) return;   // a background tab waits until it is seen
    if (!A.intro || timeAt(A, scrollY) > A.intro + 0.01) { intro = "done"; prime(A); return; }
    if (blocked) {   // no autoplay: once the frames are in, step through the intro by hand
      if (A.ready) { intro = "stepping"; introT = 0; kick(); }
      return;
    }
    v.currentTime = 0;
    const p = v.play();
    intro = "playing";
    if (p && p.catch) p.catch(() => {
      refused();
      if (intro !== "playing") return;
      intro = A.ready ? "stepping" : "pending"; introT = v.currentTime || 0; kick();
    });
  }

  function seek(c, t) {
    const v = c.video;
    if (!v || v.readyState < 1 || v.seeking) return;
    const lt = clamp(t - c.t0, 0, c.dur - 0.5 / FPS);
    if (Math.abs(v.currentTime - lt) > 0.45 / FPS) v.currentTime = lt;
  }

  // ------------------------------------------------------------ the loop
  let raf = 0, last = 0, still = 0;
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const y = scrollY;
    let busy = false;

    for (const c of chapters) {
      const near = y + vh * 2 > c.top && y < c.top + c.D + vh * 2;
      if (near) attach(c);
      if (!(y + vh > c.top - 2 && y < c.top + c.D + vh)) { if (c.cur === null) c.cur = timeAt(c, y); continue; }
      const target = timeAt(c, y);
      if (c.cur === null) c.cur = target;

      if (c === A && intro !== "done") {
        if (intro === "pending") {   // waiting for the film; give up on the intro after 6 s or once they scroll
          if (!document.hidden) introT += dt;
          if (target > A.intro + 0.02 || introT > 6) { intro = "done"; c.cur = target; introT = 0; } else c.cur = 0;
          busy = true;
        }
        else if (intro === "playing") {
          const vt = A.video.currentTime;
          if (target > A.intro + 0.02 || vt >= A.intro || A.video.ended) {
            // a video paused mid-play can keep showing the frame before currentTime: seek, so the hold's own frame shows
            A.video.pause(); intro = "done"; c.cur = Math.max(vt, A.intro); A.video.currentTime = c.cur - A.t0;
          }
          else c.cur = vt;
          busy = true;
        } else {   // stepping: autoplay was refused, so seek through the intro by hand
          introT += dt;
          if (introT >= A.intro || target > A.intro + 0.02) { intro = "done"; introT = A.intro; }
          c.cur = introT; seek(c, c.cur); busy = true;
        }
      } else {
        const d = target - c.cur;
        if (Math.abs(d) < 0.0015) c.cur = target; else { c.cur += d * Math.min(1, dt * 9); busy = true; }
        seek(c, c.cur);
      }
      const t = Math.min(c.cur, c.last);
      c.el.style.setProperty("--veil", c.veil(t).toFixed(3));
      for (const m of c.moments) {
        const [ia, ib, oa, ob] = m.t;
        const ui = seg(t, ia, ib), a = ui * (1 - seg(t, oa, ob)), k = eOut3(ui);
        if (Math.abs(a - m.a) > 0.002 || Math.abs(k - m.k) > 0.002) {
          m.el.style.setProperty("--a", a.toFixed(3)); m.el.style.setProperty("--k", k.toFixed(3));
          m.el.classList.toggle("live", a > 0.5); m.a = a; m.k = k;
        }
      }
      if (c.video && c.video.seeking) busy = true;
    }

    // the logo fades in at the film times the page gives (on the home, once the ring has left); the rail shows how
    // far down the page you are
    const logo = !CFG.logo || y > A.top + A.D ? 1 : seg(A.cur === null ? 0 : A.cur, CFG.logo[0], CFG.logo[1]);
    root.style.setProperty("--logo", logo.toFixed(3));
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    root.style.setProperty("--p", (y / max).toFixed(4));

    if (busy) still = 0; else still += dt;
    if (still < 0.5) raf = requestAnimationFrame(frame);
  }

  // keyboard: focusing a link that is still faded out brings its moment on screen
  for (const c of chapters) for (const m of c.moments) {
    m.el.addEventListener("focusin", () => {
      if (m.a > 0.5) return;
      scrollTo({ top: Math.ceil(pxAt(c, (m.t[1] + Math.min(m.t[2], c.last)) / 2)), behavior: "auto" });
    });
  }

  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", () => {
    const h = probe.offsetHeight;
    if (innerWidth !== lastW || Math.abs(h - lastH) > 120) layout();
    kick();
  });
  PHONE.addEventListener && PHONE.addEventListener("change", () => { layout(); kick(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && intro === "playing") { A.video.pause(); intro = "done"; }
    if (!document.hidden) {   // back on screen: start what waited, load what hasn't loaded
      if (intro === "pending") startIntro();
      for (const c of chapters) if (c.video && !c.ready && !(c === A && intro === "playing")) prime(c);
      kick();
    }
  });
  addEventListener("load", () => { layout(); kick(); });

  layout();
  requestAnimationFrame(() => { attach(A); kick(); });
})();
