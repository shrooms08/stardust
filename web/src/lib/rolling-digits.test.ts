import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Rolling digits (components/figure.tsx, styles in base.css). These tests run without a browser, so
 * they check the two rules whose absence let digits overlap: DM Sans digits differ a lot in width
 * (a "1" is under half as wide as a "0"), so every column must have one fixed width, and a strip must
 * step through whole digits rather than slide.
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

  it("step from whole digit to whole digit", () => {
    expect(rule(".roll .strip")).toMatch(
      /transition: transform \d+ms steps\(var\(--steps, 1\), jump-end\)/,
    );
  });
});
