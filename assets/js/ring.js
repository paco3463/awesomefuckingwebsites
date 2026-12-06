/* ring.js: the home page's ring of letters, AWESOME • FUCKING • WEBSITES •, around the ball.

   The film (film.js) has the letters fly in and form the ring, and stops at the hold. From the hold on, the film has
   no letters: this draws them, over the film, from sprites of the same letters rendered in Blender (blender/anim.py
   --ring-out, packed by make_media.py ring into assets/film/ring/<f>.webp + .json). So the ring can keep turning,
   very slowly, while the page waits for the first scroll; as you scroll it speeds up a little and blurs a little,
   and goes up with the ball (it follows the ball's path, frame by frame, as the film shows it).

   Each letter was rendered at K points around the ring (the set's light on it changes as it goes round); between two
   points it is drawn from both, turned to where it is and blended. The blur is the real thing: each letter is drawn
   at several moments of a short shutter and averaged. Off with reduced motion (film.js isn't scrubbing then). */
(() => {
  "use strict";
  const root = document.documentElement;
  if (!root.classList.contains("scrub")) return;
  const F = window.AFW_FILM;
  if (!F || !F.cfg || !F.cfg.ring) return;
  const A = F.A, CFG = F.cfg.ring;

  const W_FAST = 1.8;          // rad/s once you scroll (the hold turns at the film's own speed, data.omega)
  const SPIN_UP = 0.5;         // film seconds over which it speeds up (the first part of the scroll)
  const SHUTTER = 0.03;        // seconds of turning each frame shows (the blur)
  const FILM_SHUTTER = 0.02;   // film seconds of travel each frame shows (as the film's own motion blur)
  // the drawn ring comes on this many film frames before the hold, right over the film's own letters (the last frames
  // before the hold still have them), at their angle: a phone can show the film's next frame before a canvas drawn
  // for it, and the hold's frame has no letters, so a ring that came on at the hold could be missing for a frame
  const EARLY = 2.5;
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (u) => u * u * (3 - 2 * u);
  const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

  const PHONE = matchMedia("(max-aspect-ratio: 4/5)");
  const canvas = document.createElement("canvas");
  canvas.className = "ring"; canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");

  // ------------------------------------------------------------ the sprites and the path, per format
  let fmt = null, D = null, img = null;
  function load() {
    const f = PHONE.matches ? "m" : "d";
    if (f === fmt) return;
    fmt = f; D = null; img = null;
    const base = CFG.src.replace("{f}", f), im = new Image();
    im.src = base + ".webp";
    Promise.all([fetch(base + ".json").then((r) => r.json()), (im.decode ? im.decode() : Promise.resolve()).then(() => im)])
      .then(([d, i]) => { if (f !== fmt) return; prep(d); D = d; img = i; kick(); })
      .catch(() => {});
  }
  // how far each render's letter sits from the plain ellipse (perspective): kept, so that at a render's own angle the
  // sprite lands exactly where Blender put it, and blended in between
  function prep(d) {
    const [cx, cy, a, b] = d.path[0], step = TAU / d.K;
    d.fix = d.cells.map((cs, i) => cs.map((c, k) => {
      const psi = d.th[i] + d.theta + k * step;
      return [c[6] - (cx + a * Math.cos(psi)), c[7] - (cy - b * Math.sin(psi)), wrap(c[8] - Math.atan2(-b * Math.sin(psi), a * Math.cos(psi)))];
    }));
    d.a0 = a;
  }
  function pathAt(t) {
    const P = D.path, x = clamp((t - D.live) * D.fps, 0, P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), u = x - i;
    return [0, 1, 2, 3].map((j) => P[i][j] + (P[i + 1][j] - P[i][j]) * u);
  }

  // ------------------------------------------------------------ the frame the film is showing
  let shownT = null, hooked = null;
  function hook() {
    const v = A.video;
    if (!v || hooked === v) return;
    hooked = v; shownT = null;
    if (v.requestVideoFrameCallback) {
      // draw right here, so the ring changes in the same frame as the film (the hand-over at the hold is seamless)
      const cb = (now, meta) => { if (A.video !== v) return; shownT = meta.mediaTime; tick(now); kick(); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    }
  }
  function filmTime() {
    const s = F.shown ? F.shown() : null;          // phones: the frames canvas (film.js) says what it shows
    if (s !== null) return s;
    const v = A.video;
    if (!v || !A.ready) return null;
    if (v.requestVideoFrameCallback) return shownT === null ? null : A.t0 + shownT;
    return v.seeking ? null : A.t0 + v.currentTime;
  }

  // ------------------------------------------------------------ draw
  let phi = null, w = 0, on = false;
  function drawRing(ph, P, k, alpha) {
    const [cx, cy, a, b] = P, s = a / D.a0, step = TAU / D.K;
    for (let i = 0; i < D.th.length; i++) {
      const psi = D.th[i] + ph;
      const kf = ((ph - D.theta) / step % D.K + D.K) % D.K, k0 = Math.floor(kf) % D.K, k1 = (k0 + 1) % D.K, u = kf - Math.floor(kf);
      const f0 = D.fix[i][k0], f1 = D.fix[i][k1];
      const x = cx + a * Math.cos(psi) + (f0[0] + (f1[0] - f0[0]) * u) * s;
      const y = cy - b * Math.sin(psi) + (f0[1] + (f1[1] - f0[1]) * u) * s;
      const ang = Math.atan2(-b * Math.sin(psi), a * Math.cos(psi)) + f0[2] + wrap(f1[2] - f0[2]) * u;
      for (const [kk, wt] of [[k0, 1 - u], [k1, u]]) {
        if (wt < 0.002) continue;
        const c = D.cells[i][kk], r = ang - c[8], cs = Math.cos(r) * s * k, sn = Math.sin(r) * s * k;
        ctx.globalAlpha = alpha * wt;
        ctx.setTransform(cs, sn, -sn, cs, x * k, y * k);
        ctx.drawImage(img, c[0], c[1], c[2], c[3], -c[4], -c[5], c[2], c[3]);
      }
    }
  }
  function draw(t) {
    const bw = A.box.offsetWidth, bh = A.box.offsetHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(bw * dpr), ch = Math.round(bh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cw, ch);
    const k = cw / D.W, P = pathAt(t);
    if (P[1] + P[3] * 1.3 < 0) return;                       // gone through the top
    const streak = Math.abs(w) * SHUTTER * P[2] * k;           // px each letter moves in one frame's shutter
    const n = clamp(Math.ceil(streak / 2), 1, 12);
    ctx.globalCompositeOperation = "lighter";                  // the samples add up to their average
    for (let j = 0; j < n; j++) {
      const q = n === 1 ? 0 : (j + 0.5) / n - 0.5;
      drawRing(phi + q * w * SHUTTER, n === 1 ? P : pathAt(t + q * FILM_SHUTTER), k, 1 / n);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ------------------------------------------------------------ the loop: runs while chapter A's ring can be seen
  let raf = 0, last = 0, more = false, drawnAt = -1, drawnT = null;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) { raf = 0; tick(now); if (more) raf = requestAnimationFrame(frame); }
  function tick(now) {
    const dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0; last = now;
    load(); hook();
    if (canvas.parentNode !== A.box) A.box.appendChild(canvas);
    const t = D && img ? filmTime() : null;
    const show = t !== null && t >= D.live - EARLY / D.fps && t <= D.gone && !document.hidden;
    if (show) {
      if (phi === null) { phi = D.theta + D.omega * Math.min(0, t - D.live); w = D.omega; }   // before the hold: the film's angle then
      const target = D.omega + (W_FAST - D.omega) * smooth(clamp((t - D.live) / SPIN_UP, 0, 1));
      w += (target - w) * Math.min(1, dt * 5);
      phi += w * dt;
      if (now !== drawnAt || t !== drawnT || !on) { draw(t); drawnAt = now; drawnT = t; }   // once per screen frame
      on = true;
    } else if (on) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); on = false; }
    // keep going while the ring is (or is about to be) on screen; a scroll or a new film frame starts it again
    const near = scrollY < A.top + A.D + innerHeight;
    more = !document.hidden && near && (show || F.intro() !== "done" || t === null);
    if (!more) last = 0;
  }
  F.onFrame = (now) => { tick(now); if (more) kick(); };   // film.js: a new frame of chapter A is on the canvas
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", kick);
  document.addEventListener("visibilitychange", kick);
  PHONE.addEventListener && PHONE.addEventListener("change", kick);
  kick();
})();
