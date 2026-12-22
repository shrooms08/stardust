"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { ActivityRow, Address } from "@/components/activity-row";
import { Dust } from "@/components/dust";
import { Figure, RollingFigure } from "@/components/figure";
import { Handover } from "@/components/handover";
import { Icon } from "@/components/icon";
import { ProfileMenu } from "@/components/profile-menu";
import { HomeSkeleton, RowsSkeleton } from "@/components/skeletons";
import { useToast } from "@/components/toaster";
import { WithdrawSheet } from "@/components/withdraw-sheet";
import { useAccount } from "@/hooks/use-account";
import { useSavings } from "@/hooks/use-savings";
import { useTestDollars } from "@/hooks/use-test-dollars";
import { TEST_DOLLARS, USDC_UNIT } from "@/lib/config";
import { greeting } from "@/lib/time";

const ROWS = 5;

export default function HomePage() {
  const { address, balance, history } = useAccount();
  const savings = useSavings();
  const testDollars = useTestDollars();
  const toast = useToast();
  const [withdrawing, setWithdrawing] = useState(false);

  if (balance === null || !savings) {
    return (
      <>
        <h1 className="sr-only">Home</h1>
        <div className="hero-gap" />
        <Handover ready={false}>
          <AccountStatus />
          <HomeSkeleton />
        </Handover>
      </>
    );
  }

  const asking = testDollars.state.status === "working";
  const answer = testDollars.state.status === "done" ? testDollars.state.result : null;
  const claimed =
    answer?.refusal === "already_claimed" ||
    history?.items.some(({ kind }) => kind === "test_dollars") === true;
  const isNew = balance === 0n && savings.roundUps === 0 && history?.items.length === 0;

  const add = async () => {
    if (asking || answer?.refusal === "already_claimed") return;
    const outcome = await testDollars.run();
    if (outcome?.status === "failed") toast("error", outcome.message);
    if (outcome?.status === "done" && !outcome.result.refusal) {
      toast("ok", outcome.result.message.replace(/\.$/, ""));
    }
  };

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <div className="hero-gap" />
      <Handover ready>
        <section className="hero on-dark appear">
          <Dust on="dark" count={12} seed={19} />
          <div className="hero-top" style={{ zIndex: 1 }}>
            <div>
              <div className="hello">{greeting(new Date())}</div>
              <div className="address">
                <Address value={address} />
                <button
                  type="button"
                  className="press"
                  aria-label="Copy wallet address"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(address)
                      .then(() => toast("ok", "Wallet address copied"))
                  }
                >
                  <Icon name="copy" size={16} />
                </button>
              </div>
            </div>
            <ProfileMenu address={address} />
          </div>
          <div className="lbl" style={{ marginTop: 20 }}>
            Wallet balance
          </div>
          <div className="big" style={{ marginTop: 8 }}>
            <RollingFigure id="balance" value={balance} />
          </div>
          <div className="acts">
            <button
              type="button"
              className={`act ${isNew ? "pri" : ""} ${asking ? "busy" : ""}`}
              aria-disabled={claimed || asking}
              style={asking ? { opacity: 1 } : undefined}
              onClick={() => void add()}
            >
              <b>
                <Icon name="add" size={22} />
              </b>
              Add
            </button>
            <Link className={`act ${isNew ? "" : "pri"}`} href="/pay">
              <b>
                <Icon name="pay" size={22} />
              </b>
              Pay
            </Link>
            <button
              type="button"
              className="act"
              onClick={() => {
                if (savings.star > 0) setWithdrawing(true);
                else toast("ok", "You have no savings to withdraw yet");
              }}
            >
              <b>
                <Icon name="withdraw" size={22} />
              </b>
              Withdraw
            </button>
          </div>
          {answer?.refusal && (
            <div className="lbl center" role="status" style={{ marginTop: 16 }}>
              {answer.message}
            </div>
          )}
          <div className="tiles">
            <div className="tile">
              <span className="lbl">Saved</span>
              <strong>
                <span>
                  <Figure value={savings.kept} />
                </span>
              </strong>
            </div>
            <div className="tile">
              <span className="lbl">Round-ups</span>
              <strong>{savings.roundUps}</strong>
            </div>
          </div>
        </section>
        <AccountStatus />
        {isNew && (
          <div className="hint appear">
            <span className="ic ink">
              <Icon name="add" />
            </span>
            Tap Add to get {String(TEST_DOLLARS / USDC_UNIT)} test dollars.
          </div>
        )}
        <section className="sec">
          <h2>Recent activity</h2>
          <Handover ready={history !== null}>
            {!history && <RowsSkeleton />}
            {history?.items.length === 0 && (
              <p className="note lg" style={{ padding: "12px 0" }}>
                Nothing here yet.
              </p>
            )}
            {history && history.items.length > 0 && (
              <ul className="appear">
                {history.items.slice(0, ROWS).map((item) => (
                  <ActivityRow key={item.id} item={item} />
                ))}
              </ul>
            )}
          </Handover>
        </section>
        <WithdrawSheet open={withdrawing} onClose={() => setWithdrawing(false)} />
      </Handover>
    </>
  );
}
