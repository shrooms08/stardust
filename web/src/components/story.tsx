"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { SHOPS } from "@/lib/config";
import { formatMoney, roundUpOf } from "@/lib/money";
import { STORY } from "@/lib/motion";
import type { StarStage } from "@/lib/star";
import { RollingFigure } from "./figure";
import { Icon, type IconName } from "./icon";
import { Star } from "./star";

const PAYMENTS = SHOPS.slice(0, 3);
/**
 * One payment takes STEP ms: the card comes in, a pause, "saved" appears, the dust travels along the
 * path, the star brightens and the total rolls, a pause. After the third the total holds for HOLD ms,
 * then it starts again. The timings are in lib/motion.ts.
 */
const {
  step: STEP,
  hold: HOLD,
  roundUpAt: ROUND_UP_AT,
  launchAt: LAUNCH_AT,
  travel: TRAVEL,
} = STORY;
const CYCLE = STEP * PAYMENTS.length + HOLD;
const SPECKS = 14;
const ARRIVE_AT = LAUNCH_AT + TRAVEL + STORY.arriveAfter;
const PRISM = ["#7fb2ff", "#86e3b0", "#f4e38a", "#ffa6d3", "#ffffff"];

type Scene = {
  payment: number;
  roundUp: boolean;
  leaving: boolean;
  stage: StarStage;
  total: bigint;
  flare: number;
  pulse: number;
};

/** What the story shows at a moment of its loop. */
function sceneAt(clock: number, flareBase: number): Scene {
  const payment = Math.min(PAYMENTS.length - 1, Math.floor(clock / STEP));
  const within = clock - payment * STEP;
  const holding = clock >= STEP * PAYMENTS.length;
  const arrived = holding || within >= ARRIVE_AT ? payment + 1 : payment;
  // The card fades out before the next one comes in, and the last one before the story starts again
  const leaving = holding ? clock >= CYCLE - STORY.leave : within >= STEP - STORY.leave;
  return {
    payment,
    roundUp: holding || within >= ROUND_UP_AT,
    leaving,
    stage: arrived as StarStage,
    total: PAYMENTS.slice(0, arrived).reduce((sum, shop) => sum + roundUpOf(shop.price), 0n),
    flare: arrived ? flareBase + arrived : 0,
    pulse: holding ? flareBase + 1 : 0,
  };
}

/**
 * "One day of spare change" as a looping story: a payment card runs through coffee, lunch and a
 * taxi; for each, the round-up shows, specks of dust fly along a dotted path into the star, the star
 * brightens a step and flares, and the total ticks up. It runs only while on screen and the tab is
 * visible. Without scripts, or with reduced motion, the plain receipt (`fallback`) stays instead.
 */
export function Story({ fallback }: { fallback: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // A one-off switch after the page has hydrated, so the server and the first render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setOn(true);
  }, []);
  return on ? <StoryLoop /> : fallback;
}

function StoryLoop() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene>(() => sceneAt(0, 0));

  useEffect(() => {
    const element = box.current;
    const paper = canvas.current;
    const context = paper?.getContext("2d");
    if (!element || !paper || !context) return;
    let clock = 0;
    let loops = 0;
    let frame = 0;
    let last = 0;
    let visible = false;
    let shown = "";
    let path = { x0: 0, y0: 0, cx: 0, cy: 0, x1: 0, y1: 0 };

    // The dotted path runs from the card's edge to the star's centre: across on wide screens, down on
    // phones, where the two are stacked.
    const layout = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      const area = element.getBoundingClientRect();
      paper.width = Math.round(area.width * scale);
      paper.height = Math.round(area.height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      const card = element.querySelector(".scard")!.getBoundingClientRect();
      const star = element.querySelector(".sstar .star")!.getBoundingClientRect();
      const stacked = card.bottom <= star.top + 1;
      const x0 = (stacked ? card.left + card.width / 2 : card.right) - area.left;
      const y0 = (stacked ? card.bottom : card.top + card.height / 2) - area.top;
      const x1 = star.left + star.width / 2 - area.left;
      const y1 = star.top + star.height / 2 - area.top;
      path = stacked
        ? { x0, y0, x1, y1, cx: x0 + 70, cy: (y0 + y1) / 2 }
        : { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: Math.min(y0, y1) - 90 };
    };
    const at = (t: number) => {
      const u = 1 - t;
      return [
        u * u * path.x0 + 2 * u * t * path.cx + t * t * path.x1,
        u * u * path.y0 + 2 * u * t * path.cy + t * t * path.y1,
      ];
    };

    const draw = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      clock += dt;
      if (clock >= CYCLE) {
        clock -= CYCLE;
        loops++;
      }
      const next = sceneAt(clock, loops * 10);
      const key = JSON.stringify(next, (_, value) =>
        typeof value === "bigint" ? String(value) : value,
      );
      if (key !== shown) {
        shown = key;
        setScene(next);
      }

      const { width, height } = paper.getBoundingClientRect();
      context.clearRect(0, 0, width, height);
      // The dotted path
      context.fillStyle = "#fff";
      context.globalAlpha = 0.22;
      for (let t = 0.04; t < 0.96; t += 0.025) {
        const [x, y] = at(t);
        context.fillRect(x - 1, y - 1, 2, 2);
      }
      // The specks of the payment in flight
      const within = clock - next.payment * STEP;
      if (clock < STEP * PAYMENTS.length) {
        for (let i = 0; i < SPECKS; i++) {
          const t = (within - LAUNCH_AT - i * STORY.speckGap) / TRAVEL;
          if (t <= 0 || t >= 1) continue;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const [x, y] = at(eased);
          const wobble = Math.sin(t * Math.PI) * ((i % 5) - 2) * 3;
          context.globalAlpha = Math.sin(t * Math.PI) * 0.95;
          context.fillStyle = PRISM[i % PRISM.length];
          const r = 1.4 + (i % 3) * 0.4;
          context.beginPath();
          context.arc(x + wobble, y - wobble, r, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    const run = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    const sized = new ResizeObserver(layout);
    layout();
    watcher.observe(element);
    sized.observe(element);
    document.addEventListener("visibilitychange", run);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sized.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, []);

  const shop = PAYMENTS[scene.payment];
  const saved = roundUpOf(shop.price);
  return (
    <div className="story" ref={box}>
      <canvas ref={canvas} className="spath" aria-hidden="true" />
      <div className="scard">
        <div className="shead">
          <span>Payment</span>
          <span className="sstep">
            {scene.payment + 1} / {PAYMENTS.length}
          </span>
        </div>
        <div className="sbar" aria-hidden="true">
          {PAYMENTS.map((each, index) => (
            <i key={each.id} className={index <= scene.payment ? "on" : undefined} />
          ))}
        </div>
        <div className={`spay${scene.leaving ? " out" : ""}`} key={scene.payment}>
          <span className="ic">
            <Icon name={shop.id as IconName} />
          </span>
          <span className="t">
            {shop.name}
            <small>You pay</small>
          </span>
          <b>{formatMoney(shop.price)}</b>
        </div>
        <div className={`sround${scene.roundUp && !scene.leaving ? " on" : ""}`}>
          <span>Rounded up to {formatMoney(shop.price + saved)}</span>
          <span className="ptext">saved {formatMoney(saved)}</span>
        </div>
      </div>
      <div className="sstar">
        <Star
          stage={scene.stage}
          size={112}
          label="Your savings star"
          flare={scene.flare || undefined}
        />
        <span className="lbl">Total saved</span>
        <span className={`big pglow${scene.pulse ? " pulse" : ""}`}>
          <RollingFigure id="landing-story" value={scene.total} />
        </span>
      </div>
    </div>
  );
}
