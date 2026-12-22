"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { useHeldState } from "@/hooks/use-held-state";
import { useSavings } from "@/hooks/use-savings";
import { useWithdrawal } from "@/hooks/use-withdrawal";
import { transactionUrl } from "@/lib/config";
import { formatMoney } from "@/lib/money";
import { HoldButton, ProgressBar } from "./buttons";
import { Figure } from "./figure";
import { Icon } from "./icon";
import { Sheet, SheetStep } from "./sheet";

export function WithdrawSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const savings = useSavings();
  const withdrawal = useWithdrawal();
  const [everything, setEverything] = useState(false);
  const [amount, setAmount] = useState("");
  // Lets the bar run full before the result takes its place.
  const [state, finishing] = useHeldState(withdrawal.state, (s) => s.status === "working");
  const working = state.status === "working";

  const close = () => {
    onClose();
    withdrawal.reset();
    setAmount("");
    setEverything(false);
  };

  return (
    <Sheet
      open={open}
      label="Withdraw"
      size={`${state.status} ${everything} ${working && (withdrawal.approved || finishing)} ${withdrawal.formError ?? ""}`}
      onClose={working ? null : close}
      // The button that was held down says what to do next, so it has to stay readable.
      passkey={working && !withdrawal.approved && !finishing ? (everything ? "behind" : "on-top") : null}
    >
      {(state.status === "idle" || working) && (
        <SheetStep name="form">
          <h2>Withdraw</h2>
          <div className="seg" role="group" aria-label="How much">
            {[false, true].map((all) => (
              <button
                key={String(all)}
                type="button"
                aria-pressed={everything === all}
                disabled={working}
                onClick={() => setEverything(all)}
              >
                {everything === all && (
                  <m.span layoutId="how-much" className="glide" style={{ borderRadius: 999 }} />
                )}
                <span>{all ? "Everything" : "Some"}</span>
              </button>
            ))}
          </div>
          {everything ? (
            <>
              <div className="center on-pale" style={{ padding: "16px 0 8px" }}>
                <div className="lbl" style={{ color: "var(--g1)" }}>
                  Worth now
                </div>
                <div className="big md" style={{ marginTop: 8 }}>
                  <Figure value={savings?.currentValue ?? 0n} />
                </div>
              </div>
              {working && (withdrawal.approved || finishing) ? (
                <ProgressBar complete={finishing} from="Now confirm with your fingerprint" />
              ) : (
                <HoldButton
                  heldText="Now confirm with your fingerprint"
                  onHeld={withdrawal.withdrawEverything}
                >
                  Hold to withdraw everything
                </HoldButton>
              )}
            </>
          ) : (
            <form
              style={{ display: "contents" }}
              onSubmit={(event) => {
                event.preventDefault();
                withdrawal.withdrawSome(amount);
              }}
            >
              <label className="field">
                Amount
                <input
                  className="figure"
                  name="amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={amount}
                  readOnly={working}
                  aria-invalid={withdrawal.formError !== null}
                  aria-describedby="withdraw-note"
                  onChange={(event) => setAmount(event.target.value)}
                />
              </label>
              <p id="withdraw-note" className={withdrawal.formError ? "problem" : "note"}>
                {withdrawal.formError ?? `Worth now ${formatMoney(savings?.currentValue ?? 0n)}`}
              </p>
              {working && (withdrawal.approved || finishing) ? (
                <ProgressBar complete={finishing} from="Withdraw" />
              ) : (
                <button className="btn block first" aria-busy={working} disabled={working}>
                  Withdraw
                </button>
              )}
            </form>
          )}
        </SheetStep>
      )}
      {state.status === "done" && (
        <SheetStep name="done" result>
          <span className="badge">
            <Icon name="tick" size={30} />
          </span>
          <h2 className="long" role="status">{formatMoney(state.result.amount)} is back in your wallet.</h2>
          <a className="tx" href={transactionUrl(state.result.hash)} target="_blank" rel="noreferrer">
            View transaction
            <Icon name="pay" size={16} />
          </a>
          <button className="btn block" onClick={close}>
            Done
          </button>
        </SheetStep>
      )}
      {state.status === "failed" && (
        <SheetStep name="failed" result>
          <span className="badge bad">
            <Icon name="cross" size={30} />
          </span>
          <h2 className="long" role="alert">
            {withdrawal.outcomeUnknown
              ? "We're not sure this went through."
              : "The withdrawal didn't go through."}
          </h2>
          <p className="note lg">
            {state.message}
            {!withdrawal.outcomeUnknown &&
              !/Nothing was sent|savings are safe/.test(state.message) &&
              " Nothing has changed. Your savings are where they were."}
          </p>
          <button className="btn block" onClick={withdrawal.retry ?? withdrawal.reset}>
            Try again
          </button>
        </SheetStep>
      )}
    </Sheet>
  );
}
