/* marketing.js: the Marketing page.

   The hero: the Sexy Fish × Dom Pérignon film plays under a black sheet (an SVG mask), and three shapes from the set,
   a circle, a square and a triangle, are cut out of it, so the film shows through them at full strength and dimly
   everywhere else. Thin lines in the set's gradient trace the shapes, the coral ball goes round the circle and three
   sparkles twinkle. The shapes drift on their own and lean toward the pointer; as you scroll they grow until the film
   fills the screen, the words give way to the film's name, then the page goes on over it.

   The funnel: a ball rolls along the tops of the four steps as you scroll through them, lighting each one.
   The Sexy Fish feature plays the film in a phone once it's on screen. The emails read down when you point at one
   (on a phone, while one sits on screen).

   Reduced motion: the film's first frame under the still shapes, nothing moves. Data saver: the same, but the scroll
   still opens the shapes. */
(() => {
  "use strict";
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saver = !!(navigator.connection && navigator.connection.saveData);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const smooth = (u) => u * u * (3 - 2 * u);
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const GRAD = [["0", "#ffd23f"], [".28", "#ff2a12"], [".55", "#d4147a"], [".8", "#5a1cff"], ["1", "#1430ff"]];
  const gradient = (defs, id, attrs) => {
    const g = el("linearGradient", Object.assign({ id, gradientUnits: "userSpaceOnUse" }, attrs), defs);
    GRAD.forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, g));
    return g;
  };
  const ballGrad = (defs, id) => {
    const g = el("radialGradient", { id, cx: ".36", cy: ".3", r: ".75" }, defs);
    [["0", "#ffeae2"], [".3", "#ff9a82"], [".6", "#ff5a44"], ["1", "#c21d22"]].forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, g));
  };
  const STAR = (x, y, R) => {      // the set's four-point sparkle (long points every 4th, short in between)
    let d = "";
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, r = i % 4 === 0 ? R : (i % 2 === 0 ? R * 0.26 : R * 0.14);
      d += (i ? "L" : "M") + (x + Math.cos(a) * r).toFixed(1) + " " + (y + Math.sin(a) * r).toFixed(1);
    }
    return d + "Z";
  };

  // ------------------------------------------------------------------ the hero
  const hero = document.querySelector(".mk-hero");
  if (hero) {
    const stage = hero.querySelector(".mk-stage"), svg = hero.querySelector(".mk-geo"), film = hero.querySelector(".mk-film");
    const copy = hero.querySelector(".mk-copy"), credit = hero.querySelector(".mk-credit"), cap = hero.querySelector(".mk-cap");
    const live = root.classList.contains("scrub");      // the scroll opens the shapes (not with reduced motion)
    const defs = el("defs", {}, svg);
    const lineG = gradient(defs, "mk-g", {});
    ballGrad(defs, "mk-b");
    const C = el("circle", { id: "mk-c" }, defs), Q = el("polygon", { id: "mk-q" }, defs), T = el("polygon", { id: "mk-t" }, defs);
    const mask = el("mask", { id: "mk-m", maskUnits: "userSpaceOnUse", x: 0, y: 0 }, defs);
    const mrect = el("rect", { x: 0, y: 0, fill: "#fff" }, mask);
    ["mk-c", "mk-q", "mk-t"].forEach((id) => el("use", { href: "#" + id, fill: "#000" }, mask));
    const shade = el("rect", { x: 0, y: 0, fill: "#000", mask: "url(#mk-m)" }, svg);
    const lines = el("g", { fill: "none", stroke: "url(#mk-g)", "stroke-width": "1.6" }, svg);
    ["mk-c", "mk-q", "mk-t"].forEach((id) => el("use", { href: "#" + id }, lines));
    const ring = el("circle", { "stroke-width": ".8", opacity: ".45" }, lines);       // a second, wider line round the circle
    const ball = el("circle", { fill: "url(#mk-b)" }, svg);
    const sparks = [0, 1, 2].map(() => el("path", { fill: "#fff" }, svg));

    let W = 0, H = 0, port = false, X0 = 0, Y0 = 0, u = 0;
    function size() {
      W = stage.clientWidth; H = stage.clientHeight; port = W / H < 0.8;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      [mask, mrect, shade].forEach((r) => { r.setAttribute("width", W); r.setAttribute("height", H); });
      if (port) { X0 = W * 0.5; Y0 = H * 0.3; u = Math.min(W * 0.26, H * 0.15); }
      else { X0 = W * 0.715; Y0 = H * 0.5; u = Math.min(H * 0.28, W * 0.15); }
      lineG.setAttribute("x1", X0 - 2 * u); lineG.setAttribute("y1", Y0 - 1.6 * u);
      lineG.setAttribute("x2", X0 + 2 * u); lineG.setAttribute("y2", Y0 + 1.6 * u);
    }

    let mx = 0, my = 0, tx = 0, ty = 0;      // the pointer, eased
    if (!calm && matchMedia("(hover:hover)").matches) {
      addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; kick(); }, { passive: true });
    }

    const poly = (cx, cy, R, n, a) => {
      let p = "";
      for (let i = 0; i < n; i++) { const t = a + i / n * Math.PI * 2; p += (cx + Math.cos(t) * R).toFixed(1) + "," + (cy + Math.sin(t) * R).toFixed(1) + " "; }
      return p;
    };
    function draw(t, p) {
      const e = live ? smooth(seg(p, 0.04, 0.8)) : 0;
      const S = 1 + 14 * e * e;                                      // grows about the middle of the shapes
      const at = (x, y) => [X0 + (x - X0) * S, Y0 + (y - Y0) * S];
      const k = (f) => [mx * f * u, my * f * u];
      // the circle (the ball's window), the square (the cube) and the triangle (the pyramid)
      let [kx, ky] = k(0.05);
      let [cx, cy] = at(X0 + 0.2 * u + kx, Y0 - 0.45 * u + ky + Math.sin(t * 0.5) * 0.05 * u);
      const r = u * S;
      C.setAttribute("cx", cx.toFixed(1)); C.setAttribute("cy", cy.toFixed(1)); C.setAttribute("r", r.toFixed(1));
      ring.setAttribute("cx", cx.toFixed(1)); ring.setAttribute("cy", cy.toFixed(1)); ring.setAttribute("r", (r + 0.09 * u * S).toFixed(1));
      [kx, ky] = k(0.1);
      let [qx, qy] = at(X0 - 0.95 * u + kx, Y0 + 0.78 * u + ky + Math.sin(t * 0.42 + 2) * 0.04 * u);
      Q.setAttribute("points", poly(qx, qy, 0.74 * u * S, 4, 0.25 + t * 0.07));
      [kx, ky] = k(0.15);
      let [px, py] = at(X0 + 1.15 * u + kx, Y0 + 0.88 * u + ky + Math.sin(t * 0.47 + 4) * 0.04 * u);
      T.setAttribute("points", poly(px, py, 0.64 * u * S, 3, -Math.PI / 2 - t * 0.05));
      // the sheet lifts at the end; the lines, the ball and the sparkles go first
      const fade = 1 - smooth(seg(e, 0, 0.45));
      shade.setAttribute("fill-opacity", (0.72 * (1 - smooth(seg(e, 0.55, 0.95)))).toFixed(3));
      lines.setAttribute("opacity", fade.toFixed(3));
      const a = t * 0.45, rb = r + 0.24 * u * S;
      ball.setAttribute("cx", (cx + Math.cos(a) * rb).toFixed(1)); ball.setAttribute("cy", (cy + Math.sin(a) * rb).toFixed(1));
      ball.setAttribute("r", (0.12 * u).toFixed(1)); ball.setAttribute("opacity", fade.toFixed(3));
      [[-1.75, -1.2, 0.13], [1.85, -1.05, 0.09], [0.35, 1.72, 0.07]].forEach(([dx, dy, s], i) => {
        const [sx, sy] = at(X0 + dx * u, Y0 + dy * u);
        sparks[i].setAttribute("d", STAR(sx, sy, s * u * (0.85 + 0.15 * Math.sin(t * 1.3 + i * 2))));
        sparks[i].setAttribute("opacity", (fade * (0.55 + 0.45 * Math.sin(t * 1.1 + i * 2.1))).toFixed(3));
      });
      // the words go, the film's name comes
      if (live) {
        stage.style.setProperty("--co", (1 - smooth(seg(p, 0, 0.24))).toFixed(3));
        stage.style.setProperty("--cy", (-70 * smooth(seg(p, 0, 0.3))).toFixed(1) + "px");
        stage.style.setProperty("--ko", (1 - smooth(seg(p, 0.45, 0.62))).toFixed(3));
        stage.style.setProperty("--ao", smooth(seg(p, 0.66, 0.86)).toFixed(3));
      }
    }

    const progress = () => { const r = hero.getBoundingClientRect(), span = r.height - innerHeight; return span > 0 ? clamp(-r.top / span, 0, 1) : 0; };
    let raf = 0, last = 0, t = 0, near = true;
    function frame(now) {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      if (!calm) t += dt;
      mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
      draw(t, progress());
      if (!calm && near && !document.hidden) raf = requestAnimationFrame(frame); else last = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    size(); draw(0, progress());
    root.classList.add("mk-live");
    let to = 0;
    addEventListener("resize", () => { clearTimeout(to); to = setTimeout(() => { size(); pick(); kick(); }, 120); });
    addEventListener("scroll", kick, { passive: true });
    document.addEventListener("visibilitychange", kick);

    // the film: the 9:16 cut on a tall screen, the 16:9 band on a wide one; it plays only while the hero is on screen
    let want = "";
    function pick() {
      if (calm || saver || !film) return;
      const src = port ? film.dataset.m : film.dataset.d;
      if (src === want) return;
      want = src; film.classList.remove("on");
      film.src = src; film.preload = "auto";
      const p = film.play(); if (p && p.catch) p.catch(() => {});      // Low Power Mode: the still stays
    }
    if (film) film.addEventListener("playing", () => film.classList.add("on"));
    pick();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => {
        near = es[es.length - 1].isIntersecting;
        if (film && film.src) { if (near) { const p = film.play(); if (p && p.catch) p.catch(() => {}); } else film.pause(); }
        kick();
      }, { rootMargin: "100px 0px" }).observe(hero);
    }
    kick();
  }

  // ------------------------------------------------------------------ the funnel
  const steps = document.querySelector(".steps");
  if (steps) {
    const sv = steps.querySelector(".steps-path"), track = sv.querySelector(".sp-track"), lit = sv.querySelector(".sp-lit"), sb = sv.querySelector(".sp-ball");
    const items = [...steps.querySelectorAll(".step")];
    const defs = el("defs", {}, sv);
    const g = gradient(defs, "sp-g", {});
    ballGrad(defs, "sp-b");
    lit.setAttribute("stroke", "url(#sp-g)"); sb.setAttribute("fill", "url(#sp-b)");
    let L = 0, starts = [], column = false, R = 11;
    function build() {
      const o = steps.getBoundingClientRect();
      const rs = items.map((it) => { const r = it.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top }; });
      column = rs.every((r) => Math.abs(r.l - rs[0].l) < 2);
      let d;
      if (column) {      // phones: a line down the left, the ball on it
        const x = 12;
        d = `M${x} ${rs[0].t + 4}V${rs[rs.length - 1].b}`;
        g.setAttribute("x1", 0); g.setAttribute("y1", rs[0].t); g.setAttribute("x2", 0); g.setAttribute("y2", rs[rs.length - 1].b);
      } else {           // the stairs: along each step's top, then down to the next
        const gap = rs.length > 1 ? rs[1].l - rs[0].r : 0;
        d = `M${rs[0].l} ${rs[0].t}`;
        rs.forEach((r, i) => { const x = i < rs.length - 1 ? r.r + gap / 2 : r.r; d += `H${x}`; if (i < rs.length - 1) d += `V${rs[i + 1].t}`; });
        g.setAttribute("x1", rs[0].l); g.setAttribute("y1", 0); g.setAttribute("x2", rs[rs.length - 1].r); g.setAttribute("y2", 0);
      }
      track.setAttribute("d", d); lit.setAttribute("d", d);
      L = track.getTotalLength();
      lit.setAttribute("stroke-dasharray", `${L} ${L}`);
      // where along the line each step begins
      starts = rs.map((r) => {
        let lo = 0, hi = L;
        for (let k = 0; k < 24; k++) {
          const m = (lo + hi) / 2, pt = track.getPointAtLength(m);
          if (column ? pt.y < r.t : (pt.x < r.l - 1 || pt.y < r.t - 1)) lo = m; else hi = m;
        }
        return hi;
      });
    }
    function place() {
      const o = steps.getBoundingClientRect();
      const p = calm ? 1 : clamp((innerHeight * 0.62 - o.top) / Math.max(1, o.height * 0.85), 0, 1);
      const at = p * L, pt = track.getPointAtLength(at);
      lit.setAttribute("stroke-dashoffset", (L - at).toFixed(1));
      sb.setAttribute("cx", pt.x.toFixed(1)); sb.setAttribute("cy", (column ? pt.y : pt.y - R - 1.5).toFixed(1));
      items.forEach((it, i) => it.classList.toggle("lit", at >= starts[i] - 2));
    }
    let raf = 0;
    const tick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
    const rebuild = () => { build(); place(); };
    rebuild();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
    addEventListener("load", rebuild);
    let to = 0;
    addEventListener("resize", () => { clearTimeout(to); to = setTimeout(rebuild, 120); });
    addEventListener("scroll", tick, { passive: true });
  }

  // ------------------------------------------------------------------ the film in the phone
  const phone = document.querySelector(".mk-phone video");
  if (phone && !calm && !saver && "IntersectionObserver" in window) {
    new IntersectionObserver((es) => {
      if (!es[es.length - 1].isIntersecting || phone.getAttribute("src")) return;
      phone.preload = "auto"; phone.src = phone.dataset.src;
    }, { rootMargin: "150% 0px" }).observe(phone);
    new IntersectionObserver((es) => {
      if (es[es.length - 1].isIntersecting) { if (!phone.getAttribute("src")) phone.src = phone.dataset.src; const p = phone.play(); if (p && p.catch) p.catch(() => {}); }
      else phone.pause();
    }, { threshold: 0.25 }).observe(phone);
  }

  // ------------------------------------------------------------------ the emails read down
  const mails = [...document.querySelectorAll(".emails .mk-mail")];
  const shift = () => mails.forEach((m) => { const img = m.querySelector("img"); m.style.setProperty("--shift", -Math.max(0, img.offsetHeight - m.clientHeight) + "px"); });
  mails.forEach((m) => { const img = m.querySelector("img"); if (!img.complete) img.addEventListener("load", shift, { once: true }); });
  shift();
  addEventListener("resize", shift);
  if (!calm && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { threshold: 0.6 });
    mails.forEach((m) => io.observe(m));
  }
})();
