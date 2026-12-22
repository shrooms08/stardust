"use client";

import Link from "next/link";
import { useHeldState } from "@/hooks/use-held-state";
import type { Payment, PaymentStep } from "@/hooks/use-payment";
import { SHOPS, transactionUrl } from "@/lib/config";
import { type PaymentPreview, formatMoney } from "@/lib/money";
import { Address } from "./activity-row";
import { ProgressBar } from "./buttons";
import { Icon, payeeIcon } from "./icon";
import { Sheet, SheetStep } from "./sheet";
import { Burst } from "./star";
import { useToast } from "./toaster";

const isPaying = ({ step }: PaymentStep) => step === "paying";

/** Confirmation, passkey moment, progress and result of a payment. */
export function PaySheet({ payment, chosen }: { payment: Payment; chosen: string }) {
  const [current, finishing] = useHeldState(payment.current, isPaying);
  const toast = useToast();
  const paying = current.step === "paying";

  return (
    <Sheet
      open={current.step !== "choose"}
      label={current.step === "choose" ? "Payment" : `Pay ${current.payee.name}`}
      onClose={paying ? null : payment.startOver}
      layoutId={`card-${chosen}`}
      size={`${current.step} ${paying && (current.approved || finishing) ? "bar" : ""}`}
      passkey={paying && !current.approved && !finishing ? "on-top" : null}
    >
      {(current.step === "confirm" || paying) && (
        <SheetStep name="confirm">
          <PayeeHead payee={current.payee} />
          <Preview preview={current.preview} />
          {paying && (current.approved || finishing) ? (
            <ProgressBar
              complete={finishing}
              from={
                <>
                  <Icon name="fingerprint" />
                  Pay with passkey
                </>
              }
            />
          ) : (
            <button
              className="btn block first"
              aria-busy={paying}
              disabled={paying || (current.step === "confirm" && !current.canPay)}
              onClick={() => void payment.confirm()}
            >
              <Icon name="fingerprint" />
              Pay with passkey
            </button>
          )}
        </SheetStep>
      )}
      {current.step === "done" && (
        <SheetStep name="done" result>
          <span className="badge">
            <Icon name="tick" size={30} />
          </span>
          {current.notSaved ? (
            <>
              <h2 className="long" role="status">Paid {formatMoney(current.paid)}. Nothing was saved this time.</h2>
              <p className="note lg">{current.notSaved}</p>
            </>
          ) : (
            <>
              <h2 role="status">You paid {formatMoney(current.paid)}</h2>
              <div className="line save saved-pill">
                <span>Saved</span>
                <b>{formatMoney(current.saved)}</b>
                <Burst reach={90} colourful />
              </div>
            </>
          )}
          <a className="tx" href={transactionUrl(current.hash)} target="_blank" rel="noreferrer">
            View transaction
            <Icon name="pay" size={16} />
          </a>
          <Link className="btn block" href="/savings">
            See savings
          </Link>
          <button
            className="btn q block"
            onClick={() => {
              if (current.saved > 0n) toast("saved", `Saved ${formatMoney(current.saved)}`);
              payment.startOver();
            }}
          >
            Make another payment
          </button>
        </SheetStep>
      )}
      {current.step === "failed" && (
        <SheetStep name="failed" result>
          <span className="badge bad">
            <Icon name="cross" size={30} />
          </span>
          <h2 className="long" role="alert">
            {current.unknown ? "We're not sure this went through." : "The payment didn't go through."}
          </h2>
          <p className="note lg">{current.message}</p>
          <button className="btn block" onClick={payment.startOver}>
            {current.unknown ? "Close" : "Back"}
          </button>
        </SheetStep>
      )}
    </Sheet>
  );
}

function PayeeHead({ payee }: { payee: { name: string; address: string } }) {
  const shop = SHOPS.find(({ address }) => address === payee.address);
  return (
    <div className="head">
      <span className="ic pale lg">
        <Icon name={payeeIcon(shop?.id)} size={24} />
      </span>
      <h2>{shop?.name ?? <Address value={payee.address} />}</h2>
    </div>
  );
}

function Preview({ preview }: { preview: PaymentPreview }) {
  const { amount, saving, total, outcome } = preview;
  return (
    <>
      <div className="line">
        <span>You pay</span>
        <b>{formatMoney(amount)}</b>
      </div>
      {outcome === "saves" && (
        <div className="line save">
          <span>goes to your savings</span>
          <b>{formatMoney(saving)}</b>
        </div>
      )}
      {outcome === "exact_amount" && (
        <p className="note dashed">
          Nothing to save this time. This amount is already a whole number.
        </p>
      )}
      {outcome === "round_up_not_affordable" && (
        <p className="note dashed">
          Nothing to save this time. You do not have enough for the round-up.
        </p>
      )}
      {outcome === "balance_too_low" ? (
        <p className="note dashed" role="alert" style={{ color: "var(--err)" }}>
          You do not have enough test dollars for this payment.
        </p>
      ) : (
        <div className="line">
          <span>leaves your wallet</span>
          <b>{formatMoney(total)}</b>
        </div>
      )}
    </>
  );
}
