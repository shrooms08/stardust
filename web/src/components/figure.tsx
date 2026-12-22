"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/money";
import { MS, STAGGER } from "@/lib/motion";
import { type RollColumn, rollColumns } from "@/lib/rolling";

/** An amount with its decimals in grey. */
export function Figure({ value }: { value: bigint }) {
  const [whole, decimals] = formatMoney(value).split(".");
  return (
    <>
      {whole}
      <span className="d">.{decimals}</span>
    </>
  );
}

/** The amount each figure showed last, so it can roll from there on the next screen. */
const lastShown = new Map<string, bigint>();

/**
 * A big amount whose digits roll to their new value like an odometer, the cents first. When the
 * figure gains or loses a digit (9.99 to 10.00), the leading digit rolls in or away and fades, and
 * the figure eases sideways into its new width instead of jumping (lib/rolling.ts).
 */
export function RollingFigure({ id, value, from }: { id: string; value: bigint; from?: bigint }) {
  const [shown, setShown] = useState(() => from ?? lastShown.get(id) ?? value);
  // While a change of length plays: the figure before it, and whether the columns have begun to roll
  const [change, setChange] = useState<{ before: string; rolling: boolean } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  const shownBefore = useRef(shown);
  const rightEdge = useRef<number | null>(null);

  useEffect(() => {
    lastShown.set(id, value);
    // Paint the old digits once, so the browser has something to roll from.
    const frame = requestAnimationFrame(() => {
      const before = formatMoney(shownBefore.current);
      setChange(before.length === formatMoney(value).length ? null : { before, rolling: false });
      setShown(value);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, value]);

  useLayoutEffect(() => {
    shownBefore.current = shown;
    const element = box.current;
    if (!element) return;
    const right = element.getBoundingClientRect().right;
    if (change && !change.rolling) {
      // The new columns still show the old figure: hold it where it was, then let it glide over
      if (rightEdge.current !== null && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        element.style.transition = "none";
        element.style.transform = `translateX(${rightEdge.current - right}px)`;
      }
      const frame = requestAnimationFrame(() => setChange({ ...change, rolling: true }));
      return () => cancelAnimationFrame(frame);
    }
    if (change?.rolling) {
      element.style.transition = "";
      element.style.transform = "";
      const timer = setTimeout(() => setChange(null), MS.roll + STAGGER.roll * 12);
      return () => clearTimeout(timer);
    }
    rightEdge.current = right;
  }, [shown, change]);

  const text = formatMoney(shown);
  const { gone, kept } = rollColumns(text, change?.before ?? null, change?.rolling ?? true);
  return (
    <>
      <span className="sr-only">{formatMoney(value)}</span>
      <span className="rollset" aria-hidden="true" ref={box}>
        {gone.length > 0 && <span className="roll-gone">{gone.map(Column)}</span>}
        {kept.map(Column)}
      </span>
    </>
  );
}

/** One column of a rolling figure: a digit's strip, or a "." or ",". The cents and the point are grey. */
function Column({ place, char, digit, fade }: RollColumn) {
  const className = [place <= 2 ? "d" : "", fade ? `r-${fade}` : ""].join(" ").trim() || undefined;
  return (
    <span key={place} className={className}>
      {digit === null ? char : <Digit digit={digit} place={place} />}
    </span>
  );
}

/**
 * An amount drawn as odometer columns that rest on its digits. The landing page's styles roll them
 * (styles/motion.css), so it needs no script and reads correctly if none runs.
 */
export function StillRoll({ value }: { value: bigint }) {
  const text = formatMoney(value);
  const point = text.indexOf(".");
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((character, index) => {
          const place = text.length - 1 - index;
          const dim = index >= point ? "d" : undefined;
          return /\d/.test(character) ? (
            <span key={place} className={dim}>
              <Digit digit={Number(character)} place={place} />
            </span>
          ) : (
            <span key={place} className={dim}>
              {character}
            </span>
          );
        })}
      </span>
    </>
  );
}

/**
 * One digit's column: a strip of 0 to 9 that rolls to the digit (base.css). Every column has the same
 * width, wide enough for any digit, because DM Sans has no tabular figures and its digits differ a lot
 * in width; a column as wide as its own digit let a wider one spill over its neighbours while it
 * passed. The column clips its strip, so a rolling digit stays in its own column, and at rest the
 * strip sits on one whole digit. `--place` counts from the right, so the cents roll first.
 */
function Digit({ digit, place }: { digit: number; place: number }) {
  return (
    <span className="roll">
      <span className="strip" style={{ "--digit": digit, "--place": place } as React.CSSProperties}>
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}
