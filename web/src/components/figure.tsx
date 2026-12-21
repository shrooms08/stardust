"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/money";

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

/** A big amount whose digits roll to their new value like an odometer. */
export function RollingFigure({ id, value, from }: { id: string; value: bigint; from?: bigint }) {
  const [shown, setShown] = useState(() => from ?? lastShown.get(id) ?? value);

  useEffect(() => {
    lastShown.set(id, value);
    // Paint the old digits once, so the browser has something to roll from.
    const frame = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(frame);
  }, [id, value]);

  const text = formatMoney(shown);
  const point = text.indexOf(".");
  return (
    <>
      <span className="sr-only">{formatMoney(value)}</span>
      <span aria-hidden="true">
        {[...text].map((character, index) => {
          const place = text.length - 1 - index; // counted from the right, so columns keep their place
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
 * An amount drawn as odometer columns that rest on its digits. The landing page's styles roll them
 * (styles/motion.css), so it needs no script and reads correctly if none runs. `--k` counts digits
 * from the left, so they can roll one after another.
 */
export function StillRoll({ value }: { value: bigint }) {
  const text = formatMoney(value);
  const point = text.indexOf(".");
  let k = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text].map((character, index) => {
          const place = text.length - 1 - index;
          const dim = index >= point ? "d" : undefined;
          return /\d/.test(character) ? (
            <span key={place} className={dim} style={{ "--k": k++ } as React.CSSProperties}>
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
 * One digit's column: a strip of 0 to 9 that moves to the digit. Every column has the same width
 * (base.css), wide enough for any digit, because DM Sans has no tabular figures and its digits differ a
 * lot in width; a column as wide as its own digit let a wider one spill over its neighbours while it
 * passed. The strip steps from whole digit to whole digit (`--steps`), so no frame shows half of one.
 */
function Digit({ digit, place }: { digit: number; place: number }) {
  const [last, setLast] = useState(digit);
  const [steps, setSteps] = useState(1);
  if (digit !== last) {
    setSteps(Math.abs(digit - last));
    setLast(digit);
  }
  return (
    <span className="roll">
      <span
        className="strip"
        style={{ "--digit": digit, "--place": place, "--steps": steps } as React.CSSProperties}
      >
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}
