/* home.js: the home page film, driven by the scroll.
   The film is three chapters of Blender frames (assets/film/<d|m>/<a|b|c>-<720|1080>.mp4, a keyframe every 12 frames,
   so seeking is quick both ways). Each chapter's stage sticks while its section scrolls; the scroll position becomes a
   film time, the video seeks to it, and the type fades in and out at the film times in each moment's data-t.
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

  // film times in seconds. segs: [from, to, scroll weight in % of the screen height per second of film]
  const CH = {
    a: { t0: 0, frames: 293, intro: 4.8,
         segs: [[4.8, 5.4, 40], [5.4, 6.2, 45], [6.2, 6.95, 45], [6.95, 9.1, 50], [9.1, 9.7333, 45]],
         veil: (t) => seg(t, 9.4, 9.72) },
    b: { t0: 404 / FPS, frames: 195,
         segs: [[13.4667, 14.75, 45], [14.75, 15.85, 80], [15.85, 16.75, 45], [16.75, 17.25, 110], [17.25, 18.4, 45], [18.4, 19.05, 90], [19.05, 19.9333, 50]],
         veil: (t) => Math.max(1 - seg(t, 13.4667, 13.75), seg(t, 19.6, 19.92)) },
    c: { t0: 644 / FPS, frames: 77,
         segs: [[21.4667, 22.8, 50], [22.8, 24.0, 40]],
         veil: (t) => 1 - seg(t, 21.4667, 21.75) },
  };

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
  const A = CH.a;
  let intro = "pending";            // pending → playing (or stepping) → done
  let introT = 0, vh = 0, lastW = 0, lastH = 0;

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
    return `assets/film/${f}/${c.key}-${big ? "1080" : "720"}.mp4`;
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
    v.addEventListener("loadeddata", () => {
      c.ready = true;
      if (c.poster) c.poster.classList.add("gone");
      if (c === A && intro === "pending") startIntro();
      kick();
    }, { once: true });
    if (c.poster) c.box.insertBefore(v, c.poster); else c.box.appendChild(v);
    if (c !== A) {   // iOS buffers a muted inline video only once it has been played
      const p = v.play();
      if (p && p.then) p.then(() => v.pause()).catch(() => {});
    }
  }

  // chapter A opens by itself: the letters fly in and form the ring, then the scroll takes over
  function startIntro() {
    if (intro !== "pending" || document.hidden) return;   // a background tab waits until it is seen
    if (timeAt(A, scrollY) > A.intro + 0.01) { intro = "done"; return; }
    const v = A.video;
    v.currentTime = 0;
    const p = v.play();
    intro = "playing";
    if (p && p.catch) p.catch(() => { intro = "stepping"; introT = v.currentTime || 0; kick(); });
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
          if (target > A.intro + 0.02 || vt >= A.intro || A.video.ended) { A.video.pause(); intro = "done"; c.cur = Math.max(vt, A.intro); }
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

    // the logo appears once the circle has left; the rail shows how far down the page you are
    const logo = y > A.top + A.D ? 1 : seg(A.cur === null ? 0 : A.cur, 6.2, 6.5);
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
    if (!document.hidden && intro === "pending" && A.ready) { startIntro(); kick(); }
  });
  addEventListener("load", () => { layout(); kick(); });

  layout();
  requestAnimationFrame(() => { attach(A); kick(); });
})();
