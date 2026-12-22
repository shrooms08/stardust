import type { OPENING } from "./motion";

/**
 * The opening sequence: dust flies together into the logo, the logo flares, and the page appears.
 *
 * It runs as an inline script at the top of the page (INTRO_SCRIPT in app/(app)/layout.tsx), so it
 * starts before the rest of the page has loaded, which keeps loading behind it. The function below is
 * turned into text, so it must not use anything outside itself: its timings and curves are handed to
 * it from lib/motion.ts (`OPENING`).
 *
 * - On the landing page (about 2.8 s) the logo then glides into the hero's logo pill and the hero's
 *   own entrance continues from there (styles/motion.css waits while `html[data-intro="landing"]`).
 *   If the page has not finished loading by then, the assembled logo waits with the counter.
 * - In the app, and when someone signs in, a short version (1.1 s) only forms, flares and fades.
 * - With reduced motion it is a plain fade of the logo.
 * - A click, a tap or a key skips it. A hidden tab ends it. If anything goes wrong it removes itself,
 *   and styles/motion.css fades it out after 7 s whatever happens. Nothing on the page waits for it.
 */
export function stardustIntro(config: {
  dots: string;
  arms: number;
  swirl: string;
  star: string;
  motion: typeof OPENING;
}) {
  type Mode = "landing" | "app";
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motion = config.motion;
  let stopCurrent: (() => void) | null = null;
  const stopRunning = () => {
    if (stopCurrent) stopCurrent();
  };

  const bytes = Uint8Array.from(atob(config.dots), (c) => c.charCodeAt(0));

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
          setTimeout(() => removeEventListener("click", swallow, true), motion.skipFade * 3);
        }
        setTimeout(() => root.remove(), motion.skipFade);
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

    const fadeOut = (ms: number, easing = motion.exit) => {
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing, fill: "forwards" });
      later(ms, () => end(false));
    };

    // Reduced motion: the logo fades in and the screen fades away, as plainly as ever.
    if (reduce) {
      const plain = motion.reduced;
      canvas.remove();
      logo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: plain.in, fill: "forwards" });
      later(short ? plain.holdApp : plain.holdLanding, () => fadeOut(plain.out, plain.curve));
      return;
    }

    // The dust: a whirlpool. Each speck winds inward along the logo's own spiral extended beyond its
    // arms, so an arm is drawn from its tip toward its root. CURL is how the arms curl, measured from
    // the artwork: going outward their angle falls by about 1.9 radians for each e-fold of radius.
    // Screen angles grow clockwise, so inward along the arms is clockwise (TURN), the way the logo
    // turns on the page.
    const CURL = -1.9;
    const TURN = 1;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    context.scale(scale, scale);
    const timing = short ? motion.app : motion.landing;
    const fly = timing.fly; // by then every speck has arrived
    const settle = fly + timing.settle; // the cloud keeps turning until then, easing to rest
    const keepEvery = small || short ? 2 : 1;
    const middleX = left + size / 2;
    const middleY = top + size / 2;
    const reach = Math.hypot(width, height) / 2;
    type Dot = {
      r1: number;
      a1: number;
      r0: number;
      floor: number;
      spin: number;
      at: number;
      time: number;
      star: boolean;
    };
    const dots: Dot[] = [];
    for (let i = 0; i < bytes.length / 2; i++) {
      const star = i >= config.arms;
      if (!star && i % keepEvery) continue;
      const ox = (bytes[i * 2] / 255 - 0.5) * size;
      const oy = (bytes[i * 2 + 1] / 255 - 0.5) * size;
      const r1 = Math.hypot(ox, oy);
      const outward = Math.min(1, r1 / (size / 2)); // 0 at the centre, 1 at an arm's tip
      // Outer arms settle first, inner parts later, the centre star last
      const finish = star
        ? fly * (0.97 + Math.random() * 0.05)
        : fly * (0.6 + (1 - outward) * 0.3 + (Math.random() - 0.5) * 0.08);
      const time = fly * (star ? 0.4 + Math.random() * 0.15 : 0.5 + Math.random() * 0.25);
      const at = Math.max(0, finish - time);
      dots.push({
        r1,
        a1: Math.atan2(oy, ox),
        r0:
          r1 +
          reach * (star ? 0.1 + Math.random() * 0.2 : (short ? 0.25 : 0.3) + Math.random() * 0.6),
        floor: Math.max(r1, size * 0.06),
        spin: short ? Math.PI * (0.8 + Math.random() * 0.3) : 0.5 + Math.random() * 0.6,
        at,
        time: finish - at,
        star,
      });
    }
    const radius = small || short ? 1.15 : 1.35;
    const swirlImage = logo.querySelector("img") as HTMLImageElement;
    const settleTurn = short ? 0.3 : 0.6; // radians the whole cloud still turns while easing to rest

    const began = performance.now();
    // Starts from rest without a jolt, is quickest a third of the way, then slows gently into place
    const arrive = (s: number) => 1 - (1 - s) * (1 - s) * (1 - s) * (1 + 3 * s);
    const draw = (now: number) => {
      const elapsed = now - began;
      const resting = Math.min(1, elapsed / settle);
      const left = 1 - resting;
      const whole = -TURN * settleTurn * left * left * left;
      swirlImage.style.transform = `rotate(${whole}rad)`;
      // Fade the last frame instead of clearing it: a faint, short trail behind the fastest specks
      context.globalAlpha = 1;
      context.fillStyle = "rgba(7, 7, 9, 0.42)";
      context.fillRect(0, 0, width, height);
      context.fillStyle = "#fff";
      for (const dot of dots) {
        const s = Math.min(1, Math.max(0, (elapsed - dot.at) / dot.time));
        if (dot.star && s === 0) continue;
        const inward = arrive(s);
        const r = dot.r1 + (dot.r0 - dot.r1) * (1 - inward);
        const along = short ? 0 : CURL * Math.log((r - dot.r1 + dot.floor) / dot.floor);
        const lead = short ? 1 - inward : (1 - inward) * (1 - inward); // the cloud's own turning
        const angle = dot.a1 + along - TURN * dot.spin * lead + whole;
        context.globalAlpha = dot.star ? 0.95 * s * s : 0.8 * (0.3 + 0.7 * s);
        context.fillRect(
          middleX + r * Math.cos(angle) - radius,
          middleY + r * Math.sin(angle) - radius,
          radius * 2,
          radius * 2,
        );
      }
      if (!short)
        count.textContent = String(Math.min(99, Math.floor(resting * 100))).padStart(3, "0");
      if (elapsed < settle) frame = requestAnimationFrame(draw);
      else {
        swirlImage.style.transform = "";
        swirlImage.classList.add("turning"); // the logo's own slow turn takes over
      }
    };
    frame = requestAnimationFrame(draw);

    // While it still turns, the dots soften into the solid logo; the centre star flares last.
    // The flare blooms quickly and fades slowly, still growing as it goes.
    later(fly - timing.blend / 4, () => {
      const blend = { duration: timing.blend, easing: motion.move, fill: "forwards" as const };
      canvas.animate([{ opacity: 1 }, { opacity: 0 }], blend);
      logo.animate([{ opacity: 0 }, { opacity: 1 }], blend);
      flare.animate(
        [
          { opacity: 0, transform: "scale(0.3)", easing: motion.enter },
          { opacity: 1, transform: "scale(1)", offset: 0.35, easing: motion.move },
          { opacity: 0, transform: "scale(1.6)" },
        ],
        { duration: timing.flare, delay: timing.flareDelay, fill: "forwards" },
      );
    });

    if (short) {
      later(fly + motion.app.fadeAfter, () => fadeOut(motion.app.fade));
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
        // Turn the swirl into the same angle as the pill's own turning swirl as it lands there
        const angleOf = (element: Element | null) => {
          const turn = element ? new DOMMatrix(getComputedStyle(element).transform) : null;
          return turn ? Math.atan2(turn.b, turn.a) : 0;
        };
        const from = angleOf(swirlImage);
        const glideTime = motion.landing.glide;
        const to =
          angleOf(target?.querySelector(".swirl") ?? null) +
          (glideTime / motion.swirlTurn) * 2 * Math.PI;
        const glide = { duration: glideTime, easing: motion.move, fill: "forwards" as const };
        swirlImage.classList.remove("turning");
        swirlImage.animate(
          [{ transform: `rotate(${from}rad)` }, { transform: `rotate(${to}rad)` }],
          glide,
        );
        logo.animate(
          [
            { transform: `translate(${left}px,${top}px) scale(1)` },
            { transform: `translate(${box.left}px,${box.top}px) scale(${box.width / size})` },
          ],
          glide,
        );
        later(glideTime + motion.landing.afterGlide, () => end(false));
      } else {
        fadeOut(motion.landing.fade);
      }
    };
    const ready = () => document.readyState === "complete";
    later(settle + 20, function wait() {
      if (ready() || performance.now() - began > motion.loadWait) handOver();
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
