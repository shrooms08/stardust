"use client";

import { useEffect, useRef } from "react";
import { STARDUST, approach } from "@/lib/motion";

/** Where text and controls sit, so the stardust stays out from behind them. */
const KEEP_CLEAR =
  ".lmenu .menu, .lpill, .tag, .sub, .cta, .fine, .example, .lerror, .stage, .lp h2, .card, .links .btn, .foot > *, .rcpt, .scard, .sstar";
/** Dark sections: stardust there is light; everywhere else it is dark. */
const DARK = ".lhero, .ldark";

type Speck = {
  kind: 0 | 1 | 2; // a speck, a small dotted star, a larger dotted star nearer the viewer
  x: number; // share of the width
  y: number; // place in a band one screen tall
  size: number;
  depth: number; // how much it moves with scroll
  alpha: number;
  twinkle: number;
  phase: number;
  turn: number;
  drift: number;
  seen: number; // fades to 0 behind text
  ox: number; // pushed aside by the pointer
  oy: number;
};

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function makeSpecks(small: boolean): Speck[] {
  const random = seeded(29);
  const counts: [Speck["kind"], number][] = small
    ? [
        [0, 50],
        [1, 7],
        [2, 3],
      ]
    : [
        [0, 120],
        [1, 14],
        [2, 6],
      ];
  const specks: Speck[] = [];
  for (const [kind, count] of counts) {
    for (let i = 0; i < count; i++) {
      specks.push({
        kind,
        x: random(),
        y: random(),
        size:
          kind === 0
            ? (small ? 0.6 : 0.7) + random() * 0.7
            : kind === 1
              ? 4 + random() * 2
              : (small ? 7 : 9) + random() * 4,
        depth:
          kind === 0
            ? 0.08 + random() * 0.2
            : kind === 1
              ? 0.25 + random() * 0.15
              : 0.55 + random() * 0.25,
        alpha: kind === 0 ? 0.35 + random() * 0.45 : 0.5 + random() * 0.35,
        twinkle: 0.25 + random() * 0.85, // radians a second: one slow breath every 5 to 25 s
        phase: random() * Math.PI * 2,
        turn: (random() - 0.5) * 0.12,
        drift: 10 + random() * 26,
        seen: 1,
        ox: 0,
        oy: 0,
      });
    }
  }
  return specks;
}

type Box = { left: number; top: number; right: number; bottom: number };
type Trail = { x: number; y: number; vx: number; vy: number; born: number; size: number };
type Shooting = { x: number; y: number; vx: number; vy: number; born: number; box: Box };

/**
 * The landing page's stardust: one canvas fixed over the whole page, drawn once per display frame
 * while the tab is visible. Every movement follows the clock, so it is the same at 60 or 120 Hz. Specks and dotted four-point stars twinkle, turn and drift, nearer ones
 * move more with scroll, they are light over dark sections and dark over pale ones, and they fade
 * out wherever text or a control sits. Now and then a shooting star crosses a dark section. With a
 * mouse, specks step aside from the pointer and a short trail follows it. With reduced motion the
 * specks stand still and are only redrawn when the page scrolls.
 */
export function StarLayer() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = !still && matchMedia("(hover: hover) and (pointer: fine)").matches;
    let width = 0;
    let height = 0;
    let small = false;
    let specks: Speck[] = [];

    const resize = () => {
      width = innerWidth;
      height = innerHeight;
      const wasSmall = small;
      small = width < 720;
      if (!specks.length || wasSmall !== small) specks = makeSpecks(small);
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      measure();
    };

    // Text and controls, in page coordinates, measured now and then rather than every frame.
    let clear: Box[] = [];
    const measure = () => {
      const top = scrollY;
      clear = [...document.querySelectorAll(KEEP_CLEAR)].map((element) => {
        const box = element.getBoundingClientRect();
        const fixed = element.closest(".lmenu") !== null;
        return {
          left: box.left - 10,
          right: box.right + 10,
          top: box.top - 10 + (fixed ? 0 : top),
          bottom: box.bottom + 10 + (fixed ? 0 : top),
          fixed,
        } as Box & { fixed: boolean };
      });
    };
    const isClear = (x: number, y: number, top: number) =>
      !clear.some((box) => {
        const shift = (box as Box & { fixed: boolean }).fixed ? 0 : top;
        return x > box.left && x < box.right && y > box.top - shift && y < box.bottom - shift;
      });

    let dark: Box[] = [];
    const inDark = (x: number, y: number) =>
      dark.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom);

    let px = -1e4;
    let py = -1e4;
    const trail: Trail[] = [];
    let shooting: Shooting | null = null;
    let nextShot = 4000 + Math.random() * 4000;

    // Round dots where they are big enough to tell; tiny ones as squares, which are cheaper
    const dot = (x: number, y: number, r: number) => {
      if (r < 0.9) return context.fillRect(x - r, y - r, r * 2, r * 2);
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    };
    const colour = (light: boolean, alpha: number) => {
      context.globalAlpha = light ? alpha : alpha * 0.55;
      context.fillStyle = light ? "#fff" : "#151517";
    };

    let frame = 0;
    let last = 0;
    let measured = 0;
    const draw = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      const t = still ? 0 : now / 1000;
      const top = scrollY;
      if (now - measured > STARDUST.measure) {
        measured = now;
        measure();
      }
      dark = [...document.querySelectorAll(DARK)].map((element) => element.getBoundingClientRect());
      context.clearRect(0, 0, width, height);
      const band = height + 60;

      for (const speck of specks) {
        let x = speck.x * width + Math.sin(t * 0.09 + speck.phase) * speck.drift;
        let y =
          ((((speck.y * band -
            top * speck.depth +
            Math.cos(t * 0.07 + speck.phase) * speck.drift * 0.6 -
            t * 4) %
            band) +
            band) %
            band) -
          30;
        if (pointer) {
          const dx = x - px;
          const dy = y - py;
          const distance = Math.hypot(dx, dy);
          const push = distance < 90 && distance > 0 ? (1 - distance / 90) * 10 : 0;
          speck.ox = approach(speck.ox, push ? (dx / distance) * push : 0, dt, STARDUST.push);
          speck.oy = approach(speck.oy, push ? (dy / distance) * push : 0, dt, STARDUST.push);
          x += speck.ox;
          y += speck.oy;
        }
        const target = isClear(x, y, top) ? 1 : 0;
        speck.seen = still ? target : approach(speck.seen, target, dt, STARDUST.clear);
        if (speck.seen < 0.02) continue;
        // Two slow waves of different lengths, so no two specks breathe alike
        const shimmer = still
          ? 0.8
          : 0.55 +
            0.3 * Math.sin(t * speck.twinkle + speck.phase) +
            0.15 * Math.sin(t * speck.twinkle * 0.37 + speck.phase * 2.3);
        colour(inDark(x, y), speck.alpha * shimmer * speck.seen);
        if (speck.kind === 0) {
          dot(x, y, speck.size);
          continue;
        }
        // A four-point star drawn as dots: a brighter centre and four tapering arms
        const steps = speck.kind === 1 ? 3 : 5;
        const angle = speck.phase + t * speck.turn;
        const r = speck.kind === 1 ? 0.8 : 1.05;
        dot(x, y, r * 1.3);
        for (let arm = 0; arm < 4; arm++) {
          const ax = Math.cos(angle + (arm * Math.PI) / 2);
          const ay = Math.sin(angle + (arm * Math.PI) / 2);
          for (let k = 1; k <= steps; k++) {
            const along = (k / steps) * speck.size;
            dot(x + ax * along, y + ay * along, r * (1 - k / (steps + 1.5)));
          }
        }
      }

      if (!still) {
        // A shooting star across a dark section that fills a good part of the screen
        nextShot -= dt;
        if (!shooting && nextShot < 0) {
          nextShot = 6000 + Math.random() * 6000;
          const box = dark.find(
            (each) => Math.min(each.bottom, height) - Math.max(each.top, 0) > 220,
          );
          if (box) {
            const fromLeft = Math.random() < 0.5;
            const visibleTop = Math.max(box.top, 0);
            const speed = 0.75;
            shooting = {
              x:
                box.left +
                (fromLeft ? 0.15 : 0.55) * (box.right - box.left) +
                Math.random() * 0.3 * (box.right - box.left),
              y: visibleTop + 40 + Math.random() * 120,
              vx: (fromLeft ? 1 : -1) * speed * 0.9,
              vy: speed * 0.42,
              born: now,
              box: {
                left: box.left,
                top: visibleTop,
                right: box.right,
                bottom: Math.min(box.bottom, height),
              },
            };
          }
        }
        if (shooting) {
          const age = now - shooting.born;
          if (age > 900) shooting = null;
          else {
            context.save();
            const { box } = shooting;
            context.beginPath();
            context.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
            context.clip();
            const fade = age < 120 ? age / 120 : 1 - (age - 120) / 780;
            for (let k = 0; k < 16; k++) {
              const back = age - k * 9;
              if (back < 0) break;
              colour(true, fade * (1 - k / 16) * 0.9);
              dot(
                shooting.x + shooting.vx * back,
                shooting.y + shooting.vy * back,
                1.2 * (1 - k / 20),
              );
            }
            context.restore();
          }
        }
        // The pointer's trail: soft specks that fade out gently, quickly at first and then slowly
        for (let i = trail.length - 1; i >= 0; i--) {
          const speck = trail[i];
          const age = (now - speck.born) / STARDUST.trail;
          if (age >= 1) {
            trail.splice(i, 1);
            continue;
          }
          speck.x += speck.vx * dt;
          speck.y += speck.vy * dt;
          colour(inDark(speck.x, speck.y), (1 - age) * (1 - age) * 0.7);
          dot(speck.x, speck.y, speck.size * (1 - age * 0.5));
        }
      }
      context.globalAlpha = 1;
      if (!still && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const run = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(frame) : run());
    let lastTrail = { x: -1e4, y: -1e4 };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      px = event.clientX;
      py = event.clientY;
      if (Math.hypot(px - lastTrail.x, py - lastTrail.y) < 10 || trail.length > 40) return;
      lastTrail = { x: px, y: py };
      trail.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 0.04,
        vy: 0.01 + Math.random() * 0.03,
        born: performance.now(),
        size: 0.8 + Math.random() * 0.9,
      });
    };
    const onLeave = () => {
      px = -1e4;
      py = -1e4;
    };
    const onScroll = () => {
      if (still) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
      }
    };

    resize();
    run();
    addEventListener("resize", resize, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (pointer) {
      addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize);
      removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="starlayer" aria-hidden="true" />;
}
