import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EASE, LOOP, MS, REDUCED_CSS, STAGGER, cssName, cubicBezier } from "./motion";

/**
 * lib/motion.ts is the one source of the site's timings and curves. styles/tokens.css repeats them as
 * CSS custom properties; these tests keep the two equal and check that nothing else sets its own.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const tokens = source("../styles/tokens.css");
const declared = new Map(
  [...tokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
    name,
    value.replace(/\s+/g, " ").trim(),
  ]),
);

describe("motion tokens", () => {
  it("are all declared in tokens.css with the same values", () => {
    for (const [key, ms] of Object.entries(MS)) {
      expect(declared.get(cssName("t", key)), key).toBe(`${ms}ms`);
    }
    for (const [key, ms] of Object.entries(STAGGER)) {
      expect(declared.get(cssName("stagger", key)), key).toBe(`${ms}ms`);
    }
    for (const [key, curve] of Object.entries(EASE)) {
      expect(declared.get(cssName("ease", key)), key).toBe(cubicBezier(curve));
    }
    for (const [key, value] of Object.entries(LOOP)) {
      expect(declared.get(cssName("loop", key)), key).toBe(value);
    }
    for (const [key, value] of Object.entries(REDUCED_CSS)) {
      expect(declared.get(cssName("reduced", key)), key).toBe(value);
    }
  });

  it("follow the house rules: exits are 60 to 70 percent of their entrance", () => {
    for (const size of ["micro", "small", "medium", "large"] as const) {
      const share = MS[`${size}Exit`] / MS[size];
      expect(share, size).toBeGreaterThanOrEqual(0.6);
      expect(share, size).toBeLessThanOrEqual(0.7);
    }
  });
});

const STYLES = ["app.css", "base.css", "landing.css", "motion.css"];
/** A literal time other than 0s, or a curve, written outside tokens.css */
const LITERAL_TIME = /(?<![\w-])(?!0s\b)\d*\.?\d+m?s\b/;
const LITERAL_CURVE = /cubic-bezier\(|steps\(|linear\(|(?<![\w-])ease(-in-out|-in|-out)?(?![\w-])/;

describe("stylesheets", () => {
  it.each(STYLES)("%s takes every duration and curve from the tokens", (file) => {
    const css = source(`../styles/${file}`).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const line of css.split("\n")) {
      expect(line, file).not.toMatch(LITERAL_TIME);
      expect(line, file).not.toMatch(LITERAL_CURVE);
    }
  });
});

const SCRIPTS = [
  ...readdirSync(new URL("../components", import.meta.url)).map((file) => `../components/${file}`),
  ...readdirSync(new URL("../hooks", import.meta.url)).map((file) => `../hooks/${file}`),
  "./intro.ts",
];

describe("scripts", () => {
  it.each(SCRIPTS)("%s takes every duration and curve from lib/motion.ts", (file) => {
    const code = source(file);
    expect(code).not.toMatch(/\b(duration|delay):\s*\d/);
    expect(code).not.toMatch(/\bease:\s*\[/);
    expect(code).not.toMatch(/\beasing:\s*["'`]/);
    expect(code).not.toMatch(LITERAL_CURVE);
    expect(code).not.toMatch(/setTimeout\([^)]*,\s*\d+\s*\)/);
    expect(code).not.toMatch(/setInterval\(/);
  });
});
