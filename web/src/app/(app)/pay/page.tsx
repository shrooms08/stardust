"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { Icon, payeeIcon } from "@/components/icon";
import { PaySheet } from "@/components/pay-sheet";
import { type Payment, usePayment } from "@/hooks/use-payment";
import { SHOPS } from "@/lib/config";
import { formatMoney } from "@/lib/money";

/** The sheet grows out of the card with the same id. See `chosen` in components/pay-sheet.tsx. */
const cardId = (id: string) => `card-${id}`;

export default function PayPage() {
  const payment = usePayment();
  const [chosen, setChosen] = useState("other");

  return (
    <>
      <div className="page">
        <h1>Pay</h1>
        <AccountStatus />
        <div className="shops">
          {SHOPS.map((shop) => (
            <m.button
              key={shop.id}
              type="button"
              className="shop"
              layoutId={cardId(shop.id)}
              style={{ borderRadius: 20 }}
              disabled={!payment.ready}
              onClick={() => {
                setChosen(shop.id);
                payment.chooseShop(shop, shop.price);
              }}
            >
              <span className="ic pale">
                <Icon name={payeeIcon(shop.id)} size={22} />
              </span>
              <span>
                {shop.name}
                <b>{formatMoney(shop.price)}</b>
              </span>
            </m.button>
          ))}
        </div>
        <SomeoneElse payment={payment} onChosen={() => setChosen("other")} />
      </div>
      <PaySheet payment={payment} chosen={chosen} />
    </>
  );
}

function SomeoneElse({ payment, onChosen }: { payment: Payment; onChosen: () => void }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [edited, setEdited] = useState(false); // since the last "Continue"

  if (!open) {
    return (
      <button type="button" className="other press" onClick={() => setOpen(true)}>
        <span className="ic pale">
          <Icon name="right" />
        </span>
        <span>Pay someone else</span>
        <Icon name="chevron" size={18} />
      </button>
    );
  }
  return (
    <m.form
      className="other-form appear"
      layoutId={cardId("other")}
      style={{ borderRadius: 20 }}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setEdited(false);
        onChosen();
        payment.chooseOther(address, amount);
      }}
    >
      <div className="head">
        <span className="ic pale">
          <Icon name="right" />
        </span>
        Pay someone else
      </div>
      <label className="field">
        Wallet address
        <input
          className="mono"
          name="address"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
            setEdited(true);
          }}
        />
      </label>
      <label className="field">
        Amount
        <input
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setEdited(true);
          }}
        />
      </label>
      {payment.formError && !edited && (
        <p className="problem" role="alert">
          {payment.formError}
        </p>
      )}
      <button className="btn block" disabled={!payment.ready}>
        Continue
      </button>
    </m.form>
  );
}
