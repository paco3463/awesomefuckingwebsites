/* studio.js: the Studio page's intro film and its moving background.

   The intro: the pyramid and the cube from our Blender set (blender/studio.py) play full screen, then the film shrinks
   into the picture at the top of the page, whose still is the film's last frame. Scrolling, a tap, a key or "Skip intro"
   ends it at once (it fades away). It is left out with reduced motion or data saver on, when the page is opened at an
   anchor or from the back button (the head script decides, before the first paint), and if the film can't play.

   The background: a long gradient in the set's colors, and two soft lights, that move as the page scrolls. With reduced
   motion it stays still. */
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
    const W = innerWidth, H = innerHeight, t0 = performance.now(), D = 1000;
    intro.classList.add("landing");
    (function step(now) {
      const u = Math.min(1, (now - t0) / D), e = ease(u), r = art.getBoundingClientRect();   // follows the picture
      box.style.left = r.left * e + "px"; box.style.top = r.top * e + "px";
      box.style.width = W + (r.width - W) * e + "px"; box.style.height = H + (r.height - H) * e + "px";
      box.style.borderRadius = 4 * e + "px";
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
