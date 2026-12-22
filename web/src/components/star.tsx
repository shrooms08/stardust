import Image from "next/image";
import outline from "@/assets/swirl-outline.webp";
import point from "@/assets/star.webp";
import swirl from "@/assets/swirl.webp";
import type { StarStage } from "@/lib/star";

/** Where dust orbits the star: left, top (in %) and opacity. Stage 2 shows the first three. */
const ORBIT = [
  [4, 34, 1],
  [92, 58, 1],
  [40, 97, 0.6],
  [70, 3, 1],
  [16, 80, 0.7],
  [97, 30, 0.5],
  [22, 8, 0.8],
];

/** The logo, as the user's star. The swirl turns slowly; the centre star stays still and brightens. */
export function Star({
  stage,
  size,
  label,
  flare,
}: {
  stage: StarStage;
  size: number;
  label: string;
  /** Changes to a new number to play the round-up moment once. */
  flare?: number;
}) {
  return (
    <div
      className={`star s${stage}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <span className="halo" />
      <span className="core" />
      <Image className="swirl" src={stage === 0 ? outline : swirl} alt="" unoptimized priority />
      <Image className="pt" src={point} alt="" unoptimized priority />
      <span className="orbit">
        {ORBIT.slice(0, [0, 0, 3, 7][stage]).map(([left, top, opacity]) => (
          <i key={left} style={{ left: `${left}%`, top: `${top}%`, opacity }} />
        ))}
      </span>
      {flare ? <Burst key={flare} reach={size * 0.75} /> : null}
    </div>
  );
}

/** The plain logo: the same two layers, without the glow. */
export function Logo({ size }: { size: number }) {
  return (
    <span className="star" style={{ width: size, height: size }} aria-hidden="true">
      <Image className="swirl" src={swirl} alt="" unoptimized priority />
      <Image className="pt" src={point} alt="" unoptimized priority />
    </span>
  );
}

const PRISM = ["#7fb2ff", "#86e3b0", "#f4e38a", "#ffa6d3"];

/**
 * The round-up moment: a few specks spiral in, then a flare swells and fades slowly. Takes about 1.8
 * seconds (styles/motion.css). Inside "Saved" on a result it waits for the tick first.
 */
export function Burst({ reach, colourful = false }: { reach: number; colourful?: boolean }) {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: 7 }, (_, index) => (
        <i
          key={index}
          style={
            {
              "--from": `${index * 51}deg`,
              "--far": `${Math.round(reach * (0.8 + (index % 3) * 0.15))}px`,
              "--i": index,
              "--tint": colourful ? PRISM[index % PRISM.length] : undefined,
            } as React.CSSProperties
          }
        />
      ))}
      {!colourful && <b />}
    </span>
  );
}
