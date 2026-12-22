/**
 * The site's motion: every duration, curve, stagger and spring, in one place. styles/tokens.css repeats
 * each of these as a CSS custom property of the same value (`MS.smallExit` is `--t-small-exit`,
 * `EASE.move` is `--ease-move`); lib/motion.test.ts keeps the two equal and checks that no stylesheet or
 * component sets a time or curve of its own.
 *
 * - Things that arrive start at once and slow gently into place (`enter`). Things that travel from one
 *   place to another ease in and out (`move`). Things that leave are quicker (`exit`), about two
 *   thirds of their entrance.
 * - Springs settle without a bounce. Only the small pops and the magnetic button overshoot, slightly.
 * - Times are in milliseconds and every animation is driven by the clock, never by counting frames.
 */

type Curve = [number, number, number, number];

export const EASE: Record<"enter" | "move" | "exit", Curve> = {
  enter: [0.16, 1, 0.3, 1],
  move: [0.65, 0, 0.35, 1],
  exit: [0.4, 0, 1, 1],
};

export const MS = {
  // The five sizes, and their exits
  micro: 220, // hover, press, focus
  microExit: 140,
  small: 420, // pills, toasts, a page change
  smallExit: 270,
  medium: 600, // sheets, the card that grows into a sheet, the dim behind it
  mediumExit: 390,
  large: 960, // the hero's pieces, section entrances
  largeExit: 620,
  show: 1700, // the star's round-up moment

  // Particular moments
  roll: 700, // a rolling digit
  morph: 450, // a button turning into its progress bar
  tick: 600, // the tick on a result drawing itself
  hold: 250, // the pause after a big moment, before the next thing
  colourWait: 100, // a menu label changes colour once the gliding pill is under way
  pulse: 900, // "Saved 0.60" glowing
  pressHold: 1200, // how long to press and hold
  progress: 1200, // the progress bar's first stretch
  progressWait: 25000, // then its slow creep while the network confirms
  burstSpecks: 900, // the round-up's specks spiralling in
  burstFlareAt: 850,
  burstFlare: 900,
  dissolve: 700, // the opening's dark screen clearing
  scroll: 1000, // the length scroll-linked animations are mapped onto in older browsers
  coverWait: 250, // the dark cover under the opening, before its script has drawn
  cover: 200,
  safetyWait: 7000, // the opening removes itself by then, whatever happens
  safety: 300,
};

export const STAGGER = {
  items: 120, // between items of a sequence: lines, cards, steps
  roll: 45, // between the columns of a rolling number, from the right
  speck: 30, // between the specks of a round-up
};

/** Sheets and pills: critically damped, so they settle without a bounce. */
export const SPRING = { type: "spring", stiffness: 200, damping: 28, mass: 1 } as const;

/** Periods of things that turn or breathe without end. */
export const LOOP = {
  swirl: "160s",
  orbit: "48s",
  arms: "360s",
  pulse: "1.4s",
  breathe: "2s",
  busy: "1s",
};

/**
 * With reduced motion the site keeps its earlier, plain timings: fades only, no movement.
 * `REDUCED_CSS` is in tokens.css as `--reduced-*`; `REDUCED` is the same for the animation library.
 */
export const REDUCED_CSS = {
  press: "120ms",
  appear: "200ms",
  menu: "240ms",
  fade: "400ms",
  reveal: "500ms",
  star: "600ms",
  fill: "240ms",
  "hold-back": "200ms",
  hold: "1200ms",
  progress: "1200ms",
  "progress-wait": "25s",
  curve: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  plain: "ease-out",
  ease: "ease",
  "colour-wait": "60ms",
};
const REDUCED_CURVE: Curve = [0.2, 0.8, 0.2, 1];
export const REDUCED = {
  base: { duration: 0.24, ease: REDUCED_CURVE },
  sheet: { duration: 0.28, ease: REDUCED_CURVE },
  step: { duration: 0.2 },
  exit: { duration: 0.18 },
};

const seconds = (ms: number) => ms / 1000;

/** Transitions for the animation library (motion). */
export const TRANSITION = {
  enter: (ms: number = MS.medium) => ({ duration: seconds(ms), ease: EASE.enter }),
  move: (ms: number = MS.medium) => ({ duration: seconds(ms), ease: EASE.move }),
  exit: (ms: number = MS.mediumExit) => ({ duration: seconds(ms), ease: EASE.exit }),
  spring: SPRING,
};

/** The opening sequence (lib/intro.ts), which runs before anything else and so is handed these. */
export const OPENING = {
  landing: {
    fly: 1450, // by then every speck has arrived
    settle: 600, // the cloud keeps turning after that, easing to rest
    blend: 520, // the specks soften into the solid logo
    flareDelay: 140,
    flare: 1000,
    glide: 700, // into the hero's logo pill
    fade: 560, // when there is no pill to glide into
    afterGlide: 40,
  },
  app: { fly: 620, settle: 240, blend: 300, flareDelay: 80, flare: 520, fadeAfter: 200, fade: 280 },
  // Reduced motion: unchanged
  reduced: { in: 300, holdLanding: 600, holdApp: 300, out: 300, curve: REDUCED_CSS.plain },
  skipFade: 350,
  loadWait: 5000, // the assembled logo waits at most this long for the page to load
  swirlTurn: 160000, // the logo's swirl turns once in this time (LOOP.swirl)
  enter: cubicBezier(EASE.enter),
  move: cubicBezier(EASE.move),
  exit: cubicBezier(EASE.exit),
};

/** The landing page's story: one payment every `step`, then a pause on the total before it repeats. */
export const STORY = {
  step: 5000,
  hold: 3400,
  roundUpAt: 900, // "saved" appears
  launchAt: 1500, // the dust leaves the card
  travel: 1200, // along the dotted path
  speckGap: 26,
  arriveAfter: 200, // the star brightens and the total rolls this long after the dust lands
  leave: 400, // the card and its round-up fade out this long before the next payment
};

/** The round-up moment on Savings: the star grows as the flare swells, the total rolls at its peak. */
export const ROUND_UP = {
  growAt: MS.burstFlareAt + MS.burstFlare * 0.28,
  rollAt: MS.burstFlareAt + MS.burstFlare * 0.4,
};

/** After a progress bar runs full, it holds a moment before the result takes its place. */
export const FINISH_HOLD = MS.small + MS.hold;

/** The landing page's stardust layer and pointer effects. Time constants of gentle easing, in ms. */
export const STARDUST = {
  trail: 700, // a pointer trail speck fades over this
  push: 160, // specks step aside from the pointer
  clear: 120, // specks fade out behind text
  measure: 500, // how often text and controls are measured again
  magnet: 140, // the main button follows the pointer this far behind
};

/** How long a toast stays. */
export const TOAST_MS = 4000;

/** `cubic-bezier(...)` for a curve, as CSS and the Web Animations API write it. */
export function cubicBezier(curve: Curve): string {
  return `cubic-bezier(${curve.join(", ")})`;
}

/** The CSS custom property for a token: `cssName("t", "smallExit")` is `--t-small-exit`. */
export function cssName(group: string, key: string): string {
  return `--${group}-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/** Eases a value toward a target by the share a time constant gives for `dt` ms, at any frame rate. */
export function approach(from: number, to: number, dt: number, constant: number): number {
  return to + (from - to) * Math.exp(-dt / constant);
}
