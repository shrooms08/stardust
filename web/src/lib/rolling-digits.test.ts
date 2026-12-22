import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RollingFigure } from "@/components/figure";
import { digitsAt, rollColumns } from "./rolling";

/**
 * Rolling digits (components/figure.tsx, styles in base.css). These tests run without a browser, so
 * they check the rules whose absence let digits overlap: DM Sans digits differ a lot in width (a "1"
 * is under half as wide as a "0"), so every column must have one fixed width and clip its strip; and
 * a strip at rest must sit exactly on one digit. Within those rules the strip may roll smoothly.
 */
const css = readFileSync(new URL("../styles/base.css", import.meta.url), "utf8");
const rule = (selector: string) => {
  const match = css.match(new RegExp(`(^|\\n)${selector.replace(/\./g, "\\.")} \\{([^}]*)\\}`));
  return match?.[2] ?? "";
};

describe("rolling digit columns", () => {
  it("are all one fixed width, wide enough for any digit", () => {
    const width = rule(".roll").match(/\n\s*width: ([\d.]+)em;/);
    expect(width).not.toBeNull();
    // The widest DM Sans digit's ink ("0" at weight 600) is 0.62em; its neighbours leave room for 0.02.
    expect(Number(width![1])).toBeGreaterThanOrEqual(0.6);
  });

  it("are not sized by the digit they show", () => {
    expect(css).not.toMatch(/\.roll \.width/);
    expect(readFileSync(new URL("../components/figure.tsx", import.meta.url), "utf8")).not.toMatch(
      /className="width"/,
    );
  });

  it("clip their strip above and below, so a passing digit never reaches the next line", () => {
    expect(rule(".roll")).toMatch(/clip-path: inset\(0 /);
    expect(rule(".roll")).toMatch(/height: 1em;/);
  });

  it("rest exactly on one digit: the strip moves in whole digit heights", () => {
    expect(rule(".roll .strip")).toMatch(
      /transform: translateY\(calc\(var\(--digit\) \* -1em\)\);/,
    );
    expect(rule(".roll .strip > span")).toMatch(/height: 1em;/);
  });

  it("roll smoothly with the move curve, not in steps", () => {
    expect(rule(".roll .strip")).toMatch(
      /transition: transform var\(--t-roll\) var\(--ease-move\);/,
    );
    expect(rule(".roll .strip")).not.toMatch(/steps\(/);
  });

  it("roll one after another from the right", () => {
    expect(rule(".roll .strip")).toMatch(
      /transition-delay: calc\(var\(--place\) \* var\(--stagger-roll\)\);/,
    );
    const html = renderToStaticMarkup(
      createElement(RollingFigure, { id: "test", value: 12_3400000n }),
    );
    const places = [...html.matchAll(/--place:(\d+)/g)].map(([, place]) => Number(place));
    // 12.34: the cents column is 0, and every column to its left waits one step longer
    expect(places).toEqual([4, 3, 1, 0]);
    const digits = [...html.matchAll(/--digit:(\d+)/g)].map(([, digit]) => Number(digit));
    expect(digits).toEqual([1, 2, 3, 4]);
  });

  it("each hold all ten digits, so any change can roll", () => {
    const html = renderToStaticMarkup(
      createElement(RollingFigure, { id: "ten", value: 50000000n }),
    );
    const strips = html.split('class="strip"').slice(1);
    expect(strips.length).toBe(3); // 5.00
    for (const strip of strips) {
      const column = strip.split('class="roll"')[0];
      expect([...column.matchAll(/<span>(\d)<\/span>/g)].map(([, n]) => n).join("")).toBe(
        "0123456789",
      );
    }
  });
});

describe("the phone picture's total", () => {
  it("rests on 0.00 until the phone arrives and on the full amount once it is full size", () => {
    expect(digitsAt(0, "1.35")).toBe("0.00");
    expect(digitsAt(0.24, "1.35")).toBe("0.00");
    expect(digitsAt(0.37, "1.35")).toBe("1.35");
    expect(digitsAt(1, "1.35")).toBe("1.35");
  });

  it("steps each column through every digit up to its own, never past it", () => {
    const seen: string[] = [];
    for (let p = 0; p <= 1; p += 0.0005) {
      const text = digitsAt(p, "1.35");
      if (seen.at(-1) !== text) seen.push(text);
    }
    for (const [column, last] of [
      [0, 1],
      [2, 3],
      [3, 5],
    ]) {
      const digits = [...new Set(seen.map((text) => Number(text[column])))];
      expect(digits).toEqual(Array.from({ length: last + 1 }, (_, n) => n));
    }
  });
});

describe("a rolling figure that gains or loses a digit", () => {
  const show = (columns: ReturnType<typeof rollColumns>) => ({
    gone: columns.gone.map((c) => `${c.place}:${c.digit ?? c.char}:${c.fade}`),
    kept: columns.kept.map((c) => `${c.place}:${c.digit ?? c.char}:${c.fade}`),
  });

  it("first shows the old figure in the new columns, the leading digit set aside", () => {
    expect(show(rollColumns("6.60", "10.00", false))).toEqual({
      gone: ["4:1:null"],
      kept: ["3:0:null", "2:.:null", "1:0:null", "0:0:null"],
    });
  });

  it("then rolls every column to the new figure while the leading digit rolls to 0 and fades", () => {
    expect(show(rollColumns("6.60", "10.00", true))).toEqual({
      gone: ["4:0:hide"],
      kept: ["3:6:null", "2:.:null", "1:6:null", "0:0:null"],
    });
  });

  it("brings a new leading digit in from 0, unseen at first, then fading in as it rolls", () => {
    expect(show(rollColumns("10.00", "9.99", false)).kept[0]).toBe("4:0:hidden");
    expect(show(rollColumns("10.00", "9.99", true)).kept[0]).toBe("4:1:show");
  });

  it("keeps thousands separators in their place", () => {
    const { gone, kept } = show(rollColumns("999.00", "1,000.00", true));
    expect(gone).toEqual(["7:0:hide", "6:,:hide"]);
    expect(kept.map((c) => c.split(":")[1]).join("")).toBe("999.00");
  });

  it("is plain columns when the length stays the same", () => {
    expect(show(rollColumns("4.20", null, true))).toEqual({
      gone: [],
      kept: ["3:4:null", "2:.:null", "1:2:null", "0:0:null"],
    });
  });
});
