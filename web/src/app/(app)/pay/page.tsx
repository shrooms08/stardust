"use client";

import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { type Payment, type PaymentStep, usePayment } from "@/hooks/use-payment";
import { SHOPS, transactionUrl } from "@/lib/config";
import { type PaymentPreview, formatMoney } from "@/lib/money";

export default function PayPage() {
  const payment = usePayment();
  const { current } = payment;

  return (
    <>
      <h1>Pay</h1>
      <AccountStatus />
      {current.step === "choose" && <Choose payment={payment} />}
      {(current.step === "confirm" || current.step === "paying") && (
        <Confirm payment={payment} current={current} />
      )}
      {current.step === "done" && (
        <section>
          <p role="status">
            Paid {formatMoney(current.paid)} to {current.payee.name}.
          </p>
          <p>{current.notSaved ?? `Saved ${formatMoney(current.saved)}.`}</p>
          <p>
            <a href={transactionUrl(current.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
          <button onClick={payment.startOver}>Make another payment</button>
        </section>
      )}
      {current.step === "failed" && (
        <section>
          <p role="alert">{current.message}</p>
          <button onClick={payment.startOver}>Back</button>
        </section>
      )}
    </>
  );
}

function Choose({ payment }: { payment: Payment }) {
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  return (
    <>
      <h2>Demo shops</h2>
      {SHOPS.map((shop) => (
        <button
          key={shop.id}
          disabled={!payment.ready}
          onClick={() => payment.chooseShop(shop, shop.price)}
        >
          {shop.name} {formatMoney(shop.price)}
        </button>
      ))}
      <h2>Pay someone else</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          payment.chooseOther(address, amount);
        }}
      >
        <label>
          Address <br />
          <input
            name="address"
            size={60}
            autoComplete="off"
            spellCheck={false}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </label>
        <br />
        <label>
          Amount <br />
          <input
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <br />
        <button disabled={!payment.ready}>Continue</button>
      </form>
      {payment.formError && <p role="alert">{payment.formError}</p>}
    </>
  );
}

function Confirm({
  payment,
  current,
}: {
  payment: Payment;
  current: Extract<PaymentStep, { step: "confirm" | "paying" }>;
}) {
  const paying = current.step === "paying";
  const blocked = current.step === "confirm" && !current.canPay;
  return (
    <section>
      <h2>Pay {current.payee.name}</h2>
      <p className="address">{current.payee.address}</p>
      <p>{describe(current.preview)}</p>
      <button disabled={paying || blocked} onClick={() => void payment.confirm()}>
        {paying ? "Paying..." : "Pay with passkey"}
      </button>
      <button disabled={paying} onClick={payment.startOver}>
        Cancel
      </button>
    </section>
  );
}

function describe({ amount, saving, total, outcome }: PaymentPreview): string {
  const pays = `You pay ${formatMoney(amount)}.`;
  const leaves = `${formatMoney(total)} leaves your wallet in total.`;
  switch (outcome) {
    case "saves":
      return `${pays} ${formatMoney(saving)} goes to your savings. ${leaves}`;
    case "exact_amount":
      return `${pays} It is a whole amount, so nothing will be saved this time. ${leaves}`;
    case "round_up_not_affordable":
      return `${pays} You do not have enough for the round-up, so nothing will be saved this time. ${leaves}`;
    case "balance_too_low":
      return `You do not have enough test dollars to pay ${formatMoney(amount)}.`;
  }
}
