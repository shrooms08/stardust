/**
 * The opening sequence: dust flies together into the logo, the logo flares, and the page appears.
 *
 * It runs as an inline script at the top of the page (INTRO_SCRIPT in app/(app)/layout.tsx), so it
 * starts before the rest of the page has loaded, which keeps loading behind it. The function below is
 * turned into text, so it must not use anything outside itself.
 *
 * - On the landing page (about 2 s) the logo then glides into the hero's logo pill and the hero's own
 *   entrance continues from there (styles/motion.css waits while `html[data-intro="landing"]`).
 *   If the page has not finished loading by then, the assembled logo waits with the counter.
 * - In the app, and when someone signs in, a short version (0.85 s) only forms, flares and fades.
 * - With reduced motion it is a plain fade of the logo.
 * - A click, a tap or a key skips it. A hidden tab ends it. If anything goes wrong it removes itself,
 *   and styles/motion.css fades it out after 7 s whatever happens. Nothing on the page waits for it.
 */
export function stardustIntro(config: { dots: string; arms: number; swirl: string; star: string }) {
  type Mode = "landing" | "app";
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let stopCurrent: (() => void) | null = null;
  const stopRunning = () => {
    if (stopCurrent) stopCurrent();
  };

  const bytes = Uint8Array.from(atob(config.dots), (c) => c.charCodeAt(0));
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

  function start(mode: Mode) {
    stopRunning();
    const small = innerWidth < 720;
    const short = mode === "app";
    const width = innerWidth;
    const height = innerHeight;
    const size = Math.round(
      short ? 132 : Math.min(small ? 168 : 230, Math.min(width, height) * 0.42),
    );
    const left = (width - size) / 2;
    const top = (height - size) / 2;

    const root = document.createElement("div");
    root.className = "intro";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML =
      '<canvas></canvas><div class="intro-logo"><img alt="" src="' +
      config.swirl +
      '"><img alt="" src="' +
      config.star +
      '"><i></i></div><span class="intro-count">000</span>';
    const canvas = root.querySelector("canvas") as HTMLCanvasElement;
    const logo = root.querySelector(".intro-logo") as HTMLElement;
    const flare = logo.querySelector("i") as HTMLElement;
    const count = root.querySelector(".intro-count") as HTMLElement;
    logo.style.cssText = `width:${size}px;height:${size}px;transform:translate(${left}px,${top}px)`;
    if (short) count.style.display = "none";
    html.dataset.intro = mode;
    html.appendChild(root); // outside <body>, which React hydrates

    let frame = 0;
    let ended = false;
    const timers: number[] = [];
    const later = (ms: number, task: () => void) => timers.push(window.setTimeout(task, ms));

    /** Takes everything away. With `now`, at once (skipped or replaced); else after a fade. */
    function end(now: boolean, pressed = false) {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      removeEventListener("pointerdown", skip, true);
      removeEventListener("keydown", skip, true);
      document.removeEventListener("visibilitychange", onHidden);
      if (html.dataset.intro === mode) delete html.dataset.intro;
      delete html.dataset.glide;
      if (stopCurrent === stop) stopCurrent = null;
      if (now) {
        root.style.opacity = "0";
        // Catch the click that skipped it, so it does not also press a button or link underneath.
        if (pressed) {
          const swallow = (event: Event) => {
            event.stopPropagation();
            event.preventDefault();
          };
          addEventListener("click", swallow, { capture: true, once: true });
          setTimeout(() => removeEventListener("click", swallow, true), 1000);
        }
        setTimeout(() => root.remove(), 350);
      } else {
        root.remove();
      }
    }
    const stop = () => end(true);
    const skip = (event: Event) => end(true, event.type === "pointerdown");
    const onHidden = () => document.hidden && end(true);
    stopCurrent = stop;
    addEventListener("pointerdown", skip, true);
    addEventListener("keydown", skip, true);
    document.addEventListener("visibilitychange", onHidden);

    const fadeOut = (ms: number) => {
      root.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: ms,
        easing: "ease-out",
        fill: "forwards",
      });
      later(ms, () => end(false));
    };

    // Reduced motion: the logo fades in and the screen fades away.
    if (reduce) {
      canvas.remove();
      logo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "forwards" });
      later(short ? 300 : 600, () => fadeOut(300));
      return;
    }

    // The dots: where each starts, the bend of its path, when it leaves and how long it flies.
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    context.scale(scale, scale);
    const fly = short ? 460 : 1250;
    const keepEvery = small || short ? 2 : 1;
    type Dot = {
      x0: number;
      y0: number;
      cx: number;
      cy: number;
      x1: number;
      y1: number;
      at: number;
      time: number;
      star: boolean;
    };
    const dots: Dot[] = [];
    for (let i = 0; i < bytes.length / 2; i++) {
      const star = i >= config.arms;
      if (!star && i % keepEvery) continue;
      const x1 = left + (bytes[i * 2] / 255) * size;
      const y1 = top + (bytes[i * 2 + 1] / 255) * size;
      const x0 = short ? x1 + (Math.random() - 0.5) * width * 0.7 : Math.random() * width;
      const y0 = short ? y1 + (Math.random() - 0.5) * height * 0.5 : Math.random() * height;
      const bend = (Math.random() - 0.5) * 0.7;
      const time = fly * (0.55 + Math.random() * 0.4);
      dots.push({
        x0,
        y0,
        x1,
        y1,
        cx: (x0 + x1) / 2 - (y1 - y0) * bend,
        cy: (y0 + y1) / 2 + (x1 - x0) * bend,
        at: Math.random() * (fly - time),
        time,
        star,
      });
    }
    const radius = small || short ? 1.15 : 1.35;

    const began = performance.now();
    const draw = (now: number) => {
      const elapsed = now - began;
      context.clearRect(0, 0, width, height);
      for (const dot of dots) {
        const t = easeOut(Math.min(1, Math.max(0, (elapsed - dot.at) / dot.time)));
        const u = 1 - t;
        const x = u * u * dot.x0 + 2 * u * t * dot.cx + t * t * dot.x1;
        const y = u * u * dot.y0 + 2 * u * t * dot.cy + t * t * dot.y1;
        context.globalAlpha = (dot.star ? 0.95 : 0.8) * (0.35 + 0.65 * t);
        context.fillStyle = "#fff";
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
      if (!short)
        count.textContent = String(
          Math.min(99, Math.floor((elapsed / (fly + 250)) * 100)),
        ).padStart(3, "0");
      if (elapsed < fly + 260) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    // The dots become the solid logo, and the centre star flares once.
    later(fly, () => {
      canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 260,
        easing: "ease-out",
        fill: "forwards",
      });
      logo.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        easing: "ease-out",
        fill: "forwards",
      });
      flare.animate(
        [
          { opacity: 0, transform: "scale(0.3)" },
          { opacity: 1, transform: "scale(1)", offset: 0.4 },
          { opacity: 0, transform: "scale(1.5)" },
        ],
        {
          duration: short ? 320 : 560,
          delay: 120,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          fill: "forwards",
        },
      );
    });

    if (short) {
      later(fly + 140, () => fadeOut(250));
      return;
    }

    // Wait until the page has loaded (at most 5 s in all), then glide into the logo pill.
    const handOver = () => {
      count.textContent = "100";
      const target = document.querySelector(".lpill .star");
      const box = target?.getBoundingClientRect();
      const glide = box && box.width > 0 && box.bottom > 0 && box.top < height;
      delete html.dataset.intro; // the hero's entrance continues from here
      // From here the page shows, so a click is for the page, not a skip
      removeEventListener("pointerdown", skip, true);
      removeEventListener("keydown", skip, true);
      root.querySelector("canvas")?.remove();
      root.classList.add("open"); // the dark screen dissolves (styles/motion.css)
      if (glide) {
        html.dataset.glide = "";
        logo.animate(
          [
            { transform: `translate(${left}px,${top}px) scale(1)` },
            { transform: `translate(${box.left}px,${box.top}px) scale(${box.width / size})` },
          ],
          { duration: 560, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" },
        );
        later(600, () => end(false));
      } else {
        fadeOut(400);
      }
    };
    const ready = () => document.readyState === "complete";
    later(fly + 420, function wait() {
      if (ready() || performance.now() - began > 5000) handOver();
      else later(100, wait);
    });
  }

  (window as unknown as { __stardustIntro: (mode: Mode) => void }).__stardustIntro = (mode) => {
    try {
      start(mode);
    } catch {
      stopRunning();
    }
  };
  try {
    start(html.dataset.wallet === "known" ? "app" : "landing");
  } catch {
    stopRunning();
    delete html.dataset.intro;
  }
}
