import type { ReactNode } from "react";
import type { HistoryItem } from "@/lib/history";
import { formatEarned, formatMoney } from "@/lib/money";
import type { StarStage } from "@/lib/star";
import { SavingsRow } from "./activity-row";
import { Dust } from "./dust";
import { Figure } from "./figure";
import { Star } from "./star";

type SavingsHeroProps = {
  stage: StarStage;
  flare?: number;
  /** The big total, so the app can roll its digits and the landing page can show a plain one. */
  total: ReactNode;
  empty: boolean;
  roundUps: number;
  currentValue: bigint;
  earned: bigint;
  action: ReactNode;
};

/** The dark card on Savings. Shows what it is given, so the landing page uses it as well. */
export function SavingsHero(props: SavingsHeroProps) {
  const earned = formatEarned(props.earned);
  return (
    <section className="hero on-dark">
      <Dust on="dark" count={12} seed={31} />
      <div style={{ marginTop: 8 }}>
        <Star
          stage={props.stage}
          size={128}
          flare={props.flare}
          label={`Your star, stage ${props.stage}`}
        />
      </div>
      <div className="lbl" style={{ marginTop: 12 }}>
        Saved with Stardust
      </div>
      <div className={`big xl ${props.empty ? "none" : ""}`} style={{ marginTop: 8 }}>
        {props.total}
      </div>
      <div className="lbl" style={{ marginTop: 10 }}>
        {props.roundUps} {props.roundUps === 1 ? "round-up" : "round-ups"} · {earned} earned
      </div>
      <div className="tiles">
        <div className="tile">
          <span className="lbl">Worth now</span>
          <strong>
            <span>
              <Figure value={props.currentValue} />
            </span>
          </strong>
        </div>
        <div className="tile">
          <span className="lbl">Earned</span>
          {earned === formatMoney(props.earned) ? (
            <strong>
              <span>
                <Figure value={props.earned} />
              </span>
            </strong>
          ) : (
            <strong className="words">{earned}</strong>
          )}
        </div>
      </div>
      {props.action}
    </section>
  );
}

export function SavingsHistory({ items, complete }: { items: HistoryItem[]; complete: boolean }) {
  const savings = items.filter(({ kind }) => kind === "round_up" || kind === "withdrawal");
  return (
    <section className="sec appear">
      <h2>History</h2>
      {savings.length === 0 && complete && (
        <p className="note lg" style={{ padding: "20px 0" }}>
          Make your first payment to start saving
        </p>
      )}
      <ul>
        {savings.map((item) => (
          <SavingsRow key={item.id} item={item} />
        ))}
      </ul>
      {!complete && (
        <p className="note" style={{ marginTop: 8 }}>
          Older activity isn&apos;t shown. Your totals include everything.
        </p>
      )}
    </section>
  );
}
