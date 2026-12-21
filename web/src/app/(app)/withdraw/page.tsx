"use client";

import { useState } from "react";
import { AccountStatus } from "@/components/account-status";
import { useSavings } from "@/hooks/use-savings";
import { useWithdrawal } from "@/hooks/use-withdrawal";
import { transactionUrl } from "@/lib/config";
import { formatMoney } from "@/lib/money";

export default function WithdrawPage() {
  const savings = useSavings();
  const { state, formError, withdrawSome, withdrawEverything, retry } = useWithdrawal();
  const [amount, setAmount] = useState("");
  const working = state.status === "working";
  const disabled = working || !savings || savings.currentValue === 0n;

  return (
    <>
      <h1>Withdraw</h1>
      <AccountStatus />
      <p>
        {savings
          ? savings.currentValue === 0n
            ? "You have no savings to withdraw."
            : `You have ${formatMoney(savings.currentValue)} in savings.`
          : "Loading your savings..."}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          withdrawSome(amount);
        }}
      >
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
        <button disabled={disabled}>Withdraw some</button>
      </form>
      {formError && <p role="alert">{formError}</p>}
      <button disabled={disabled} onClick={withdrawEverything}>
        Withdraw everything
      </button>
      {working && <p role="status">Withdrawing...</p>}
      {state.status === "done" && (
        <p role="status">
          {formatMoney(state.result.amount)} is back in your wallet.{" "}
          <a href={transactionUrl(state.result.hash)} target="_blank" rel="noreferrer">
            See the transaction
          </a>
        </p>
      )}
      {state.status === "failed" && (
        <p role="alert">
          {state.message} {retry && <button onClick={retry}>Try again</button>}
        </p>
      )}
    </>
  );
}
