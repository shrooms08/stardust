"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/money";
import { digitsAt } from "@/lib/rolling";

/**
 * The total in the landing page's phone picture. It follows the page's scrolling (lib/rolling.ts):
 * 0.00 until the phone arrives, its amount once the phone is full size. Each column holds all ten
 * digits in one place of one fixed width, and only the digit shown is opaque, so a step is a quick
 * crossfade (styles/motion.css) and the figure at rest always shows whole digits. Before its script
 * runs, and with reduced motion, it shows the full amount and stays still.
 */
export function PhoneTotal({ value }: { value: bigint }) {
  const text = formatMoney(value);
  const box = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const stage = box.current?.closest<HTMLElement>(".stage");
    if (!stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const area = stage.getBoundingClientRect();
      const height = innerHeight;
      setShown(digitsAt((height - area.top) / (height + area.height), text));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // The first reading shows at once; from then on each step crossfades
    frame = requestAnimationFrame(() => {
      update();
      frame = requestAnimationFrame(() => {
        frame = 0;
        setLive(true);
      });
    });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, [text]);

  const point = shown.indexOf(".");
  return (
    <span ref={box} className={live ? "live" : undefined}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...shown].map((character, index) => {
          const dim = index >= point ? "d" : undefined;
          return /\d/.test(character) ? (
            <span key={index} className={dim}>
              <span className="xroll">
                {Array.from({ length: 10 }, (_, n) => (
                  <span key={n} className={n === Number(character) ? "on" : undefined}>
                    {n}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={index} className={dim}>
              {character}
            </span>
          );
        })}
      </span>
    </span>
  );
}
