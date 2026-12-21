import { useState } from "react";
import { explainAmountProblem, isWithdrawRefused } from "@/lib/messages";
import { formatMoney, parseAmount } from "@/lib/money";
import { type Withdrawal, withdraw, withdrawAll } from "@/lib/stardust";
import { useAccount } from "./use-account";
import { type ActionState, useAction } from "./use-action";

export type WithdrawalFlow = {
  state: ActionState<Withdrawal>;
  /** A problem with the typed amount. */
  formError: string | null;
  /** Withdraws the amount as typed. */
  withdrawSome: (amountText: string) => void;
  withdrawEverything: () => void;
  /** Set when the savings pool refused. Repeats the same withdrawal with a new passkey check. */
  retry: (() => void) | null;
};

/** `null` means everything. */
type Request = bigint | null;

export function useWithdrawal(): WithdrawalFlow {
  const { address, stats, refresh } = useAccount();
  const [formError, setFormError] = useState<string | null>(null);
  const [last, setLast] = useState<Request>(null);
  const { state, run } = useAction(async (request: Request) => {
    try {
      return await (request === null ? withdrawAll(address) : withdraw(address, request));
    } finally {
      void refresh(); // also after a failure, because the outcome may be unknown
    }
  });

  const start = (request: Request) => {
    setFormError(null);
    setLast(request);
    void run(request);
  };

  return {
    state,
    formError,
    withdrawSome: (amountText) => {
      const parsed = parseAmount(amountText);
      if (!parsed.ok) return setFormError(explainAmountProblem(parsed.problem));
      const available = stats?.currentValue ?? 0n;
      // Savings of 0.5999999 are shown as 0.60, so 0.60 must be accepted. The contract pays out
      // what is there.
      if (parsed.amount > available + 1000n) {
        return setFormError(`You have ${formatMoney(available)} in savings.`);
      }
      start(parsed.amount);
    },
    withdrawEverything: () => start(null),
    retry: state.status === "failed" && isWithdrawRefused(state.error) ? () => start(last) : null,
  };
}
