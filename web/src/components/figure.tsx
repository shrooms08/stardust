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

function Digit({ digit, place }: { digit: number; place: number }) {
  return (
    <span className="roll">
      {/* DM Sans digits differ in width, so the column takes the width of the digit it ends on. */}
      <span className="width">{digit}</span>
      <span className="strip" style={{ "--digit": digit, "--place": place } as React.CSSProperties}>
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  );
}
