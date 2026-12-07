/* studio.js: the Studio page's intro film and its moving background.

   The intro: the pyramid and the cube from our Blender set (blender/studio.py) play full screen, then the film shrinks
   into the picture at the top of the page, whose still is the film's last frame. Scrolling, a tap, a key or the arrow
   ends it at once (it fades away). It is left out with reduced motion or data saver on, when the page is opened at an
   anchor or from the back button (the head script decides, before the first paint), and if the film can't play.

   The background: a long gradient in the set's colors, and two soft lights, that move as the page scrolls. With reduced
   motion it stays still.

   The abstract layer (2026-12-06): every [data-ab] section gets --d, its distance in px from the middle of the screen,
   and its shapes drift by it at their own speeds (CSS). The Scent Standard's computer (.st-live) faces you straight on
   and plays the brand's hero film; it loads when it comes near and plays only while it is on screen.
   "How we work" draws its line as it comes up. With reduced motion everything stays still and the film waits for a tap. */
(() => {
  "use strict";
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------------ background
  const flow = document.querySelector(".flow");
  if (flow && !calm) {
    let queued = false;
    const set = () => {
      queued = false;
      const max = Math.max(1, root.scrollHeight - innerHeight);
      flow.style.setProperty("--p", Math.min(1, Math.max(0, scrollY / max)).toFixed(4));
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(set); } };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); set();
  }

  // ------------------------------------------------------------------ abstract shapes, the computer, the line
  const secs = [...document.querySelectorAll("[data-ab]")];
  const path = document.querySelector(".st-path");
  const c01 = (x) => Math.min(1, Math.max(0, x));
  if (!calm && secs.length) {
    let queued = false;
    const frame = () => {
      queued = false;
      const H = innerHeight;
      for (const el of secs) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -H || r.top > 2 * H) continue;
        el.style.setProperty("--d", (r.top + r.height / 2 - H / 2).toFixed(1));
      }
      if (path) {
        const r = path.getBoundingClientRect();
        path.style.setProperty("--q", c01((H * 0.85 - r.top) / (r.height * 0.9 + 1)).toFixed(4));
      }
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); frame();
  }

  // The range film (12/6, Paco: "embedded in the page naturally, not a pill box"): a cube of glowing lines on pure black,
  // drawn into a transparent canvas where each pixel's brightest channel is how solid it is, so the black vanishes and the
  // lines lie on the page's own moving background (premultiplied: color + (1 - a) x page, close to a screen blend). Until
  // the first frame is drawn, and with reduced motion, data saver or no WebGL, the page shows that first frame as a
  // see-through still (the <img> under the canvas).
  const glow = (v) => {
    const fig = v.parentElement, cv = fig.querySelector("canvas");
    const gl = cv && cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return false;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 u;uniform sampler2D t;" +
      "void main(){vec3 c=max(texture2D(t,u).rgb-.02,0.)/.98;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}"));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, x);
    const rvfc = "requestVideoFrameCallback" in v;
    let last = -1;
    const draw = () => {
      if (v.readyState >= 2 && v.videoWidth && (rvfc || v.currentTime !== last)) {
        last = v.currentTime;
        if (cv.width !== v.videoWidth || cv.height !== v.videoHeight) {
          cv.width = v.videoWidth; cv.height = v.videoHeight; gl.viewport(0, 0, cv.width, cv.height);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        fig.classList.add("on");
      }
      if (rvfc) v.requestVideoFrameCallback(draw);
      else if (!v.paused) requestAnimationFrame(draw);
    };
    if (!rvfc) v.addEventListener("play", () => requestAnimationFrame(draw));
    draw();
    return true;
  };

  // films that load when they come near and play only while on screen: The Scent Standard's computer (data-d big screens,
  // data-s the rest; with reduced motion or data saver it waits for a tap) and the range film (data-d computers, data-m
  // phones, a different crop; drawn by glow(), and left as its still when it can't move).
  const saveData = navigator.connection && navigator.connection.saveData;
  for (const v of document.querySelectorAll(".st video[data-d]")) {
    const lit = v.hasAttribute("data-glow"), near = v.closest("section") || v;
    const pick = () => (v.dataset.m && matchMedia("(max-width: 640px)").matches) ? v.dataset.m
      : (v.dataset.s && innerWidth * Math.min(devicePixelRatio || 1, 2) < 1400) ? v.dataset.s : v.dataset.d;
    let drawn = false;
    if (lit) v.addEventListener("playing", () => { if (!drawn) { drawn = true; if (!glow(v)) { v.pause(); v.removeAttribute("src"); } } });
    if (calm || saveData) {
      if (!lit) { v.controls = true; v.preload = "none"; v.src = pick(); }     // still until a tap
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver((es, io) => {
        if (es.some((e) => e.isIntersecting)) { v.src = pick(); v.preload = "auto"; io.disconnect(); }
      }, { rootMargin: "120% 0px" }).observe(near);
      new IntersectionObserver((es) => {
        for (const e of es) {
          if (e.isIntersecting && v.getAttribute("src")) { const p = v.play(); if (p) p.catch(() => { if (!lit) v.controls = true; }); }
          else v.pause();
        }
      }, { threshold: 0.15 }).observe(lit ? v.parentElement : v);
    } else if (!lit) { v.src = pick(); v.autoplay = true; }
  }

  // ------------------------------------------------------------------ intro
  const intro = document.getElementById("intro");
  if (!intro) return;
  if (!root.classList.contains("intro-on")) { intro.remove(); return; }
  const box = intro.querySelector(".intro-box"), video = intro.querySelector("video");
  const art = document.querySelector(".studio-art");
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  let done = false;

  const close = () => { root.classList.remove("intro-on", "intro-free"); intro.remove(); };
  const unlock = () => root.classList.add("intro-free");     // the page can scroll again (the film may still be fading)

  // scrolled, tapped, pressed a key or "Skip intro": the film fades away and the page is already there
  const skip = () => {
    if (done) return; done = true; unlock();
    video.pause();
    const t0 = performance.now(), D = 450;
    (function step(now) {
      const u = Math.min(1, (now - t0) / D);
      intro.style.opacity = String(1 - u);
      if (u < 1) requestAnimationFrame(step); else close();
    })(t0);
  };

  // the film is over: it shrinks into the picture at the top of the page (the picture is its last frame)
  const land = () => {
    if (done) return; done = true; unlock();
    if (!art) return skip();
    const W = innerWidth, H = innerHeight, t0 = performance.now(), D = 1000, R = parseFloat(getComputedStyle(art).borderTopLeftRadius) || 4;
    intro.classList.add("landing");
    (function step(now) {
      const u = Math.min(1, (now - t0) / D), e = ease(u), r = art.getBoundingClientRect();   // follows the picture
      box.style.left = r.left * e + "px"; box.style.top = r.top * e + "px";
      box.style.width = W + (r.width - W) * e + "px"; box.style.height = H + (r.height - H) * e + "px";
      box.style.borderRadius = R * e + "px";
      intro.style.backgroundColor = "rgba(0,0,0," + (1 - e).toFixed(3) + ")";
      if (u < 1) requestAnimationFrame(step); else close();
    })(t0);
  };

  // started scrolled down (a reload that kept its place): straight to the page
  if (scrollY > 10) { done = true; close(); return; }

  // which film: the phone one in a tall window, the bigger computer one on a wide, sharp screen
  const tall = matchMedia("(max-aspect-ratio: 4/5)").matches;
  const big = !tall && innerWidth * Math.min(devicePixelRatio || 1, 2) >= 1700;
  const base = "../assets/film/studio/" + (tall ? "m" : "d") + "/";
  video.poster = "../assets/stills/studio/" + (tall ? "m" : "d") + "/first.jpg";
  video.src = base + "intro-" + (big ? "1080" : "720") + ".mp4";

  let started = false;
  video.addEventListener("playing", () => { started = true; }, { once: true });
  video.addEventListener("ended", land);
  video.addEventListener("error", skip);
  const p = video.play();
  if (p) p.catch(skip);                                          // autoplay refused (low power mode): no intro
  setTimeout(() => { if (!started) skip(); }, 3500);             // too slow to start: no intro

  // anything that means "let me in"
  intro.querySelector(".intro-skip").addEventListener("click", skip);
  intro.addEventListener("pointerdown", (e) => { if (!e.target.closest(".intro-skip")) skip(); });
  addEventListener("wheel", skip, { passive: true, once: true });
  addEventListener("touchmove", skip, { passive: true, once: true });
  addEventListener("keydown", (e) => { if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) skip(); });
})();
