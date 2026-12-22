"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { RollingFigure } from "@/components/figure";
import { SavingsHero, SavingsHistory } from "@/components/savings-view";
import { Handover } from "@/components/handover";
import { SavingsSkeleton } from "@/components/skeletons";
import { WithdrawSheet } from "@/components/withdraw-sheet";
import { useAccount } from "@/hooks/use-account";
import { useRoundUpMoment } from "@/hooks/use-round-up-moment";
import { type Savings, useSavings } from "@/hooks/use-savings";
import type { History } from "@/lib/stardust";

export default function SavingsPage() {
  const savings = useSavings();
  const { address, history } = useAccount();
  return (
    <>
      <h1 className="sr-only">Savings</h1>
      <div className="hero-gap" />
      <AccountStatus />
      <Handover ready={Boolean(savings && history)}>
        {savings && history ? (
          <Loaded wallet={address} savings={savings} history={history} />
        ) : (
          <SavingsSkeleton />
        )}
      </Handover>
    </>
  );
}

function Loaded(props: { wallet: string; savings: Savings; history: History }) {
  const { savings, history } = props;
  const [withdrawing, setWithdrawing] = useState(false);
  const moment = useRoundUpMoment(props.wallet, savings, history.items);
  const empty = savings.star === 0;

  return (
    <>
      <SavingsHero
        stage={moment.stage}
        flare={moment.flare}
        total={
          <RollingFigure
            id="savings"
            value={moment.rolling || moment.from === undefined ? savings.kept : moment.from}
            from={moment.from}
          />
        }
        empty={empty}
        roundUps={savings.roundUps}
        currentValue={savings.currentValue}
        earned={savings.yieldEarned}
        action={
          empty ? (
            <Link className="btn w block mid" href="/pay" style={{ marginTop: 12 }}>
              Pay
            </Link>
          ) : (
            <button
              className="btn w block mid"
              style={{ marginTop: 12 }}
              onClick={() => setWithdrawing(true)}
            >
              Withdraw
            </button>
          )
        }
      />
      <SavingsHistory items={history.items} complete={history.complete} />
      <WithdrawSheet open={withdrawing} onClose={() => setWithdrawing(false)} />
    </>
  );
}
