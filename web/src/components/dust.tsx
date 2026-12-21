import type { CSSProperties } from "react";
import tileOnPale from "@/assets/dust-dark.svg";
import tileOnDark from "@/assets/dust-light.svg";

/** Repeatable "random" numbers, so the server and the browser draw the same dust. */
function scatter(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** How far each layer of the landing page's dust travels while its section scrolls by: nearer moves more. */
const DEPTHS = ["0px", "36px", "84px"];

/**
 * Stardust: a still texture, and a few specks and small stars that twinkle and drift. They are plain
 * elements animated by the browser's compositor, so there is no canvas and no timer. All of them stay
 * close to the sides (`--reach`), never behind text. Small screens show fewer (see `.dust i` in base.css).
 * With `layers`, the specks are shared out over that many layers, which the landing page moves at
 * different speeds as it scrolls (styles/motion.css).
 */
export function Dust({
  on,
  count,
  seed = 7,
  layers = 1,
}: {
  on: "dark" | "pale";
  count: number;
  seed?: number;
  layers?: number;
}) {
  const texture = on === "dark" ? tileOnDark : tileOnPale;
  const specks = drawSpecks(count, seed);
  return (
    <div className={`dust edge ${on === "pale" ? "dark" : ""}`} aria-hidden="true">
      <div className="tile-layer" style={{ backgroundImage: `url("${texture.src}")` }} />
      {layers === 1
        ? specks
        : DEPTHS.slice(0, layers).map((depth, layer) => (
            <div key={layer} className="dl sl" style={{ "--depth": depth } as CSSProperties}>
              {specks.filter((_, index) => index % layers === layer)}
            </div>
          ))}
    </div>
  );
}

function drawSpecks(count: number, seed: number) {
  const next = scatter(seed);
  return Array.from({ length: count }, (_, index) => {
    const isStar = index % 5 === 0;
    const side = next();
    const size = isStar ? 8 + next() * 8 : 1.5 + next() * 1.8;
    const style = {
      [index % 2 ? "right" : "left"]: `calc(var(--reach) * ${side.toFixed(3)})`,
      top: `${2 + next() * 94}%`,
      "--o": (isStar ? 0.35 + next() * 0.35 : 0.45 + next() * 0.5).toFixed(2),
      "--t": `${(5 + next() * 9).toFixed(1)}s`,
      "--delay": `${(-next() * 14).toFixed(1)}s`,
      "--dx": `${(next() * 24 - 12).toFixed(1)}px`,
      "--dy": `${(-6 - next() * 16).toFixed(1)}px`,
    } as CSSProperties;
    return isStar ? (
      <i key={index} style={style} className="fourpoint">
        <svg width={Math.round(size)} height={Math.round(size)} viewBox="0 0 24 24">
          <path d="M12 0c.8 7.6 4.4 11.2 12 12-7.6.8-11.2 4.4-12 12-.8-7.6-4.4-11.2-12-12 7.6-.8 11.2-4.4 12-12z" />
        </svg>
      </i>
    ) : (
      <i
        key={index}
        style={{
          ...style,
          width: size.toFixed(1) + "px",
          height: size.toFixed(1) + "px",
        }}
        className="speck"
      />
    );
  });
}
