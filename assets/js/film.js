/* film.js: a page film driven by the scroll (the home page and the SEO page).
   A film is chapters of Blender frames (<d|m>/<chapter>-<720|1080>.mp4, a keyframe every 12 frames, so seeking is
   quick both ways). Each chapter's stage sticks while its section scrolls; the scroll position becomes a film time,
   the video seeks to it, and the type fades in and out at the film times in each moment's data-t.
   The page says where its films are and how they are timed in <script type="application/json" id="film">:
     src:  the video path, with {f} (d or m), {ch} (the chapter) and {r} (720 or 1080)
     logo: [from, to] film seconds over which the header logo fades in, or null (the logo is always there)
     ring: {src} on the home page: ring.js draws the ring of letters over chapter A from the hold on
     seq:  {src, f}: on the formats in f (phones), each chapter's scrubbed part as single frames, drawn on a canvas
           ({n} is the chapter's own frame number, 4 digits); see "phones" below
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
  // shown(): the film time chapter A's frames canvas is showing (null while the video shows it); onFrame(now): ring.js
  // sets it, and is called right after each such frame is drawn, so the ring moves in the same frame as the picture
  window.AFW_FILM = { A, cfg: CFG, intro: () => intro, onFrame: null,
    shown: () => (A.seq && A.seq.on && A.seq.drawn !== null ? A.t0 + A.seq.drawn / FPS : null) };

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
    if (useSeq(c)) {
      seqInit(c);
      if (c !== A) { if (c.video) { c.video.remove(); c.video = null; } return; }   // the frames are the whole film
    } else if (c.seq) seqDrop(c);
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

  // ------------------------------------------------------------ phones: the scrubbed film as single frames
  // A phone's browser seeks a video slowly, so a film scrubbed by the scroll steps and stalls there. On the formats in
  // CFG.seq.f each chapter's scrubbed part comes as single frames instead, drawn on a canvas over the film: no seeking,
  // any frame at once, and the two frames either side of the film time blended, so the picture moves between the
  // film's 30 frames a second as smoothly as the finger (at rest it settles on a whole frame). The frames load coarse
  // to fine (every 16th first), so it scrubs from the start; the ones around the current frame are decoded ahead, more
  // of them in the direction of travel, and drawing never waits for one (it shows the nearest one that's ready).
  // Chapter A's intro still plays as video, and the frames take over at the hold; once a chapter's frames are all in,
  // the next chapter's start loading. If a chapter's frames can't be had, it falls back to its video.
  const SEQ = CFG.seq && window.fetch && window.URL && URL.createObjectURL ? CFG.seq : null;
  const useSeq = (c) => !!SEQ && !c.noSeq && SEQ.f.includes(fmt()) && !(navigator.connection && navigator.connection.saveData);
  const seqSrc = (c, n) => SEQ.src.replace("{f}", fmt()).replace("{ch}", c.key).replace("{n}", String(n).padStart(4, "0"));
  function seqInit(c) {
    if (c.seq && c.seq.fmt === fmt()) return;
    if (c.seq) seqDrop(c);
    const s0 = c.intro ? Math.round(c.intro * FPS) : 0, s1 = c.frames - 1;
    const cv = document.createElement("canvas");
    cv.className = "seq"; cv.setAttribute("aria-hidden", "true"); cv.width = 720; cv.height = 1280;
    c.box.insertBefore(cv, c.box.querySelector("canvas.ring"));   // over the film, under the ring
    const order = [], seen = new Set(), add = (n) => { if (n >= s0 && n <= s1 && !seen.has(n)) { seen.add(n); order.push(n); } };
    for (let n = s0; n <= s0 + 3; n++) add(n);             // the hold's own frames first: the hand-over needs them
    for (let step = 16; step >= 1; step >>= 1) for (let n = s0; n <= s1; n += step) add(n);
    add(s1);
    c.seq = { fmt: fmt(), cv, g: cv.getContext("2d"), s0, s1, order, next: 0, busy: 0, fails: 0, done: false, started: false,
              url: new Map(), img: new Map(), dec: 0, sized: false, on: false, disp: null, drawn: null, key: "", fc: null, dir: 1 };
  }
  function seqDrop(c) {
    const q = c.seq;
    if (!q) return;
    q.cv.remove(); q.url.forEach((u) => URL.revokeObjectURL(u)); q.img.clear(); c.seq = null;
  }
  function seqFail(c) { seqDrop(c); c.noSeq = true; kick(); }
  // chapter A's media are in (its frames, or on a computer its intro has played): site.js can load the clips now
  let filmSaid = false;
  function filmIn() { if (!filmSaid) { filmSaid = true; document.dispatchEvent(new Event("afw:film")); } }
  function seqPump(c) {
    const q = c.seq;
    if (!q) return;
    q.started = true;
    while (q.busy < 6 && q.next < q.order.length) {
      const n = q.order[q.next++];
      q.busy++;
      fetch(seqSrc(c, n)).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => {
        if (c.seq !== q) return;
        q.busy--; q.url.set(n, URL.createObjectURL(b)); seqPump(c); kick();
      }, () => {
        if (c.seq !== q) return;
        q.busy--;
        if (++q.fails > 6) seqFail(c); else { q.order.push(n); seqPump(c); }
      });
    }
    if (q.next >= q.order.length && q.busy === 0 && !q.done) {   // all in: on to the next chapter's frames
      q.done = true;
      const nx = chapters[chapters.indexOf(c) + 1];
      const next = () => { if (nx && useSeq(nx)) { seqInit(nx); if (!nx.seq.started) seqPump(nx); } };
      if (c === A) {   // the page's clips (site.js) come first, they're on screen before the next chapter
        filmIn();
        if (document.querySelector("video.clip[data-src]")) { document.addEventListener("afw:clips", next, { once: true }); setTimeout(next, 6000); }
        else next();
      } else next();
    }
  }
  // keep the frames around f decoded (ahead: how many in the direction of travel); let go of the rest
  function seqDecode(c, f, ahead) {
    const q = c.seq, i0 = Math.floor(f), d = q.dir;
    const want = [i0, i0 + 1];
    for (let k = 1; k <= ahead; k++) { want.push(d > 0 ? i0 + 1 + k : i0 - k); if (k % 3 === 0) want.push(d > 0 ? i0 - k / 3 : i0 + 1 + k / 3); }
    const keep = new Set(want.filter((n) => n >= q.s0 && n <= q.s1));
    for (const n of [...q.img.keys()]) if (!keep.has(n) && Math.abs(n - f) > ahead + 4) q.img.delete(n);
    for (const n of keep) {
      if (q.dec >= 3) break;
      if (q.img.has(n) || !q.url.has(n)) continue;
      const im = new Image();
      q.img.set(n, im); q.dec++;
      im.src = q.url.get(n);
      const fin = () => { q.dec--; if (c.seq === q) kick(); };
      (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => {
        im.ok = true;
        if (!q.sized) { q.sized = true; q.cv.width = im.naturalWidth; q.cv.height = im.naturalHeight; q.key = ""; }
        fin();
      }, () => { if (q.img.get(n) === im) q.img.delete(n); fin(); });
    }
  }
  // draw frame f (two frames blended when it falls between them); false if no frame near it is ready yet
  function seqDraw(c, f) {
    const q = c.seq, ok = (n) => { const im = q.img.get(n); return im && im.ok ? im : null; };
    let n0 = Math.floor(f), u = f - n0, a = ok(n0), b = u > 0.004 ? ok(n0 + 1) : null;
    if (!a && b && u > 0.5) { a = b; b = null; n0 += 1; u = 0; }
    if (!a) {
      let best = -1, bd = Infinity;
      q.img.forEach((im, n) => { if (im.ok && Math.abs(n - f) < bd) { bd = Math.abs(n - f); best = n; } });
      if (best < 0) return false;
      a = q.img.get(best); n0 = best; u = 0; b = null;
    }
    if (!b) u = 0;
    const key = n0 + "|" + (b ? u.toFixed(3) : "");
    if (key === q.key) return true;
    q.key = key; q.drawn = n0 + u;
    const g = q.g, W = q.cv.width, H = q.cv.height;
    g.globalAlpha = 1; g.drawImage(a, 0, 0, W, H);
    if (b) { g.globalAlpha = u; g.drawImage(b, 0, 0, W, H); g.globalAlpha = 1; }
    return true;
  }
  // one screen frame of a chapter shown as frames: true while the picture is still easing
  function seqFrame(c, t, moving, dt, now) {
    const q = c.seq;
    if (c === A && intro !== "done") return false;        // the intro plays as video
    const fc = clamp((t - c.t0) * FPS, q.s0, q.s1);
    if (q.fc !== null && fc !== q.fc) q.dir = fc > q.fc ? 1 : -1;
    q.fc = fc;
    const goal = moving ? fc : Math.round(fc);             // at rest, a whole frame (no blend left on screen)
    if (q.disp === null || !q.on) q.disp = goal;
    else { const d = goal - q.disp; q.disp = Math.abs(d) < 0.01 ? goal : q.disp + d * Math.min(1, dt * (moving ? 60 : 14)); }
    seqDecode(c, q.disp, 12);
    if (seqDraw(c, q.disp) && !q.on) { q.on = true; q.cv.classList.add("on"); if (c.poster) c.poster.classList.add("gone"); }
    if (c === A && q.on && window.AFW_FILM.onFrame) window.AFW_FILM.onFrame(now);
    return q.disp !== goal;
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
      if (near) {
        attach(c);
        if (c.seq && !c.seq.started && (c !== A || A.ready || intro === "done")) seqPump(c);
      }
      if (!(y + vh > c.top - 2 && y < c.top + c.D + vh)) {
        if (c.cur === null) c.cur = timeAt(c, y);
        if (c.seq) {   // just off screen: the frame it will come in on, decoded; further away: nothing decoded
          if (near && (c !== A || intro === "done")) seqDecode(c, clamp((timeAt(c, y) - c.t0) * FPS, c.seq.s0, c.seq.s1), 2);
          else if (!near && c.seq.img.size) c.seq.img.clear();
        }
        continue;
      }
      const target = timeAt(c, y);
      if (c.cur === null) c.cur = target;

      if (c === A && intro !== "done") {
        if (intro === "pending") {   // waiting for the film; give up on the intro after 6 s or once they scroll
          if (!document.hidden) introT += dt;
          if (target > A.intro + 0.02 || introT > 6) { intro = "done"; c.cur = target; introT = 0; } else c.cur = 0;
          busy = true;
        }
        else if (intro === "playing") {
          const vt = A.video.currentTime, q = A.seq;
          // phones: while the intro plays, the hold's frames are decoded and drawn on the (still hidden) canvas, so it
          // takes over in the very screen frame the intro ends: no seek (a phone can show nothing while a video
          // seeks), no fade, and the ring and the ball never leave
          if (q && q.url.has(q.s0)) { seqDecode(A, q.s0, 2); seqDraw(A, q.s0); }
          if (target > A.intro + 0.02 || vt >= A.intro || A.video.ended) {
            A.video.pause(); intro = "done"; c.cur = Math.max(vt, A.intro);
            // a computer has no frames: a video paused mid-play can keep showing the frame before currentTime, so
            // seek, and the hold's own frame shows
            if (!q) A.video.currentTime = c.cur - A.t0;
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
        if (!(c.seq && c.seq.on)) seek(c, c.cur);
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
      if (c.seq && seqFrame(c, t, c.cur !== target, dt, now)) busy = true;
      if (c.video && c.video.seeking) busy = true;
    }

    if (intro === "done" && !(A.seq) && A.ready) filmIn();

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
