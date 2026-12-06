/* stars.js: little stars in the black between two film chapters, behind the sections marked data-stars (the home
   page's studio pitch and its work list, the SEO page's "Them vs. us", the Analytics page's "Everything that ends in
   money.").

   From the moment that section rises out of the film's black, through it, into the black that opens the next
   chapter: small stars, and a few four-point sparkles in the set's own shape, drift about, twinkle, and sit at
   different depths (as you scroll they slide up, the far ones less). They come in as the film above goes dark and
   end as the next chapter's film comes up out of the black. The canvas sits behind the section's content and over
   the films, so it only shows where they're black (the chapters' veils say how black they are). The chapters are each
   section's neighbours; one layer serves every section on the page.

   With reduced motion they're a still field behind each section only. */
(() => {
  "use strict";
  const root = document.documentElement;
  const ch = (el) => (el && el.matches(".chapter") ? el : null);
  const secs = [...document.querySelectorAll("[data-stars]")].map((sec) => ({ sec, chA: ch(sec.previousElementSibling), chB: ch(sec.nextElementSibling) }));
  if (!secs.length) return;
  const live = root.classList.contains("scrub") && secs.every((s) => s.chA && s.chB);

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const smooth = (u) => u * u * (3 - 2 * u);
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------ sprites: a soft dot, and the set's 4-point sparkle
  const COLORS = ["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffd2bf", "#c9d0ff", "#ffe9c4"];
  const sprite = (size, paint) => { const c = document.createElement("canvas"); c.width = c.height = size; paint(c.getContext("2d"), size); return c; };
  const dots = {}, sparks = {};
  function dot(col) {
    return dots[col] || (dots[col] = sprite(32, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, col); r.addColorStop(0.16, col); r.addColorStop(0.3, col + "66"); r.addColorStop(0.6, col + "14"); r.addColorStop(1, col + "00");
      g.fillStyle = r; g.fillRect(0, 0, s, s);
    }));
  }
  function spark(col) {
    return sparks[col] || (sparks[col] = sprite(96, (g, s) => {
      const c = s / 2, R = s * 0.46, k = 0.16;
      const halo = g.createRadialGradient(c, c, 0, c, c, s * 0.3);
      halo.addColorStop(0, col + "55"); halo.addColorStop(1, col + "00");
      g.fillStyle = halo; g.fillRect(0, 0, s, s);
      g.beginPath();
      for (let i = 0; i < 16; i++) {      // blender/build_set.py star(): long points every 4th, short in between
        const a = i / 16 * TAU, rr = i % 4 === 0 ? R : (i % 2 === 0 ? R * k * 1.6 : R * k * 0.9);
        g[i ? "lineTo" : "moveTo"](c + Math.cos(a) * rr, c + Math.sin(a) * rr);
      }
      g.closePath(); g.fillStyle = col; g.fill();
    }));
  }

  // ------------------------------------------------------------ a field of stars on one canvas (sec: sized to it)
  const rnd = (a, b) => a + Math.random() * (b - a);
  function field(sec) {
    const cv = document.createElement("canvas");
    cv.className = sec ? "stars still" : "stars";
    cv.setAttribute("aria-hidden", "true");
    if (sec) sec.insertBefore(cv, sec.firstChild); else document.body.insertBefore(cv, document.body.firstChild);
    const ctx = cv.getContext("2d");
    let stars = [], W = 0, H = 0, dpr = 1;
    function build() {
      const w = sec ? sec.offsetWidth : innerWidth, h = sec ? sec.offsetHeight : innerHeight;
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (Math.abs(w - W) < 2 && stars.length) { H = h; return; }    // a phone's bar coming and going: keep the stars
      W = w; H = h;
      const n = Math.round(clamp(w * h / 7000, 70, 240)), ns = Math.max(4, Math.round(n * 0.045));
      stars = [];
      for (let i = 0; i < n; i++) {
        const sp = i < ns, z = sp ? rnd(0.45, 1) : Math.pow(Math.random(), 1.6);   // most of them far away
        stars.push({
          sp, z, x: Math.random(), y: Math.random(),
          r: sp ? rnd(6, 13) * (0.6 + 0.5 * z) : (0.45 + 1.35 * Math.pow(z, 1.4)) * rnd(0.8, 1.2),
          a: sp ? rnd(0.7, 0.95) : 0.22 + 0.7 * z,
          col: sp ? "#ffffff" : COLORS[(Math.random() * COLORS.length) | 0],
          sp0: 2.5 + 11 * z, dir: rnd(0, TAU), wf: rnd(0.15, 0.45), wp: rnd(0, TAU),   // drift: speed, heading, wander
          tf: rnd(0.5, 2.1), tp: rnd(0, TAU), tk: sp ? 0.5 : rnd(0.25, 0.6),           // twinkle: rate, phase, depth
          par: 0.05 + 0.3 * z,                                                           // how much it slides with the scroll
        });
      }
    }

    function draw(t, dt, alpha) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      if (alpha <= 0.002) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const m = 24, y0 = sec ? 0 : scrollY;
      for (const s of stars) {
        if (dt) {      // wander: the heading turns slowly back and forth, so each one moves around on its own path
          const hd = s.dir + Math.sin(t * s.wf + s.wp) * 1.4;
          s.x += Math.cos(hd) * s.sp0 * dt / W; s.y += Math.sin(hd) * s.sp0 * dt / H;
        }
        const x = ((s.x * (W + 2 * m)) % (W + 2 * m) + (W + 2 * m)) % (W + 2 * m) - m;
        const yy = s.y * (H + 2 * m) - y0 * s.par;
        const y = ((yy % (H + 2 * m)) + (H + 2 * m)) % (H + 2 * m) - m;
        const tw = 1 - s.tk * (0.5 + 0.5 * Math.sin(t * s.tf + s.tp));
        ctx.globalAlpha = alpha * s.a * tw;
        if (s.sp) {
          const d = s.r * 2 * (0.8 + 0.3 * tw);
          ctx.drawImage(spark(s.col), x - d / 2, y - d / 2, d, d);
        } else {
          const d = s.r * 8;      // the sprite's solid core is a sixth of it across, then a soft halo
          ctx.drawImage(dot(s.col), x - d / 2, y - d / 2, d, d);
        }
      }
      ctx.globalAlpha = 1;
    }
    return { build, draw };
  }

  // ------------------------------------------------------------ still (reduced motion): a field behind each section
  if (!live) {
    const fields = secs.map((s) => field(s.sec));
    const still = () => fields.forEach((f) => { f.build(); f.draw(0, 0, 1); });
    still();
    let to = 0;
    addEventListener("resize", () => { clearTimeout(to); to = setTimeout(still, 150); });
    return;
  }
  const F = field(null);

  // ------------------------------------------------------------ live: how black is what's on screen
  const veil = (el, dflt) => { const v = parseFloat(el.style.getPropertyValue("--veil")); return isNaN(v) ? dflt : v; };
  function gate1({ sec, chA, chB }) {
    const vh = innerHeight, on = (r) => r.bottom > 0 && r.top < vh;
    const ra = chA.getBoundingClientRect(), rc = sec.getBoundingClientRect(), rb = chB.getBoundingClientRect();
    // they come in as the section rises into the screen (the film above is dark by then), and stay
    let g = smooth(seg(vh - rc.top, 0, vh * 0.55)), any = false;
    if (on(rc)) any = true;
    if (on(ra)) { any = true; g = Math.min(g, smooth(seg(veil(chA, 0), 0.9, 1))); }        // never over the film itself
    if (on(rb)) { any = true; g = Math.min(g, rb.top > -vh * 1.5 ? smooth(seg(veil(chB, 1), 0.3, 1)) : 0); }  // the next film coming up
    const near = rc.bottom > -vh * 2.5 && rc.top < vh * 2.5;
    return { g: any ? g : 0, near };
  }
  function gate() {     // the sections are far apart: whichever is on screen says
    let g = 0, near = false;
    for (const s of secs) { const r = gate1(s); g = Math.max(g, r.g); near = near || r.near; }
    return { g, near };
  }

  let raf = 0, last = 0, t = 0, shown = false;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; t += dt;
    const { g, near } = gate();
    if (g > 0.002 && !document.hidden) { F.draw(t, dt, g); shown = true; }
    else if (shown) { F.draw(t, 0, 0); shown = false; }
    if (near && !document.hidden) raf = requestAnimationFrame(frame); else last = 0;
  }
  F.build();
  let to = 0;
  addEventListener("resize", () => { clearTimeout(to); to = setTimeout(() => { F.build(); kick(); }, 120); });
  addEventListener("scroll", kick, { passive: true });
  document.addEventListener("visibilitychange", kick);
  kick();
})();
