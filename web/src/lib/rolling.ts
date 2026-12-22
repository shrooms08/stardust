/**
 * The phone picture's total on the landing page follows the page's scrolling: it rests on 0.00 until
 * the phone arrives and reaches its amount as the phone reaches full size. Each column steps through
 * every digit up to its own, all together, so the total climbs without skipping.
 *
 * `progress` is how far the phone has crossed the screen: 0 just below it, 1 just gone above it.
 */
export const ROLL_FROM = 0.24;
export const ROLL_TO = 0.37;

export function digitsAt(progress: number, text: string): string {
  const share = Math.min(1, Math.max(0, (progress - ROLL_FROM) / (ROLL_TO - ROLL_FROM)));
  return text.replace(/\d/g, (digit) =>
    String(Math.min(Number(digit), Math.floor(share * Number(digit) + 1e-9))),
  );
}

export type RollColumn = {
  /** Counted from the right, so a column keeps its place when the figure grows or shrinks. */
  place: number;
  char: string;
  /** The digit the column shows now, or null for "." and ",". */
  digit: number | null;
  /** hidden: not yet shown; show: fading in; hide: fading out. */
  fade: "hidden" | "show" | "hide" | null;
};

/**
 * The columns of a rolling figure as it changes from `before` to `after`, when the two differ in
 * length (otherwise pass null as `before`). First (`rolling` false) the new columns show the old
 * figure: a leading digit that is going away is set aside in `gone`, and one that is coming is
 * unseen at 0. Then (`rolling` true) every column rolls to the new figure, a column going away rolls
 * to 0 and fades out, and a new one fades in as it rolls up from 0.
 */
export function rollColumns(
  after: string,
  before: string | null,
  rolling: boolean,
): { gone: RollColumn[]; kept: RollColumn[] } {
  const at = (text: string, place: number) => text[text.length - 1 - place];
  const column = (place: number, char: string, digit: number | null, fade: RollColumn["fade"]) => ({
    place,
    char,
    digit: /\d/.test(char) ? digit : null,
    fade,
  });
  const kept: RollColumn[] = [];
  for (let place = after.length - 1; place >= 0; place--) {
    const now = at(after, place);
    const then = before === null ? now : at(before, place);
    if (then === undefined) {
      kept.push(column(place, now, rolling ? Number(now) : 0, rolling ? "show" : "hidden"));
    } else {
      kept.push(column(place, now, Number(rolling ? now : then), null));
    }
  }
  const gone: RollColumn[] = [];
  for (let place = (before?.length ?? 0) - 1; place >= after.length; place--) {
    const then = at(before!, place);
    gone.push(column(place, then, rolling ? 0 : Number(then), rolling ? "hide" : null));
  }
  return { gone, kept };
}
