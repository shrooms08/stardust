import { useState } from "react";
import { explainAmountProblem, isOutcomeUnknown, isWithdrawRefused } from "@/lib/messages";
import { formatMoney, parseAmount } from "@/lib/money";
import { type Withdrawal, withdraw, withdrawAll } from "@/lib/stardust";
import { useAccount } from "./use-account";
import { type ActionState, useAction } from "./use-action";

export type WithdrawalFlow = {
  state: ActionState<Withdrawal>;
  /** While working: the passkey check is done and only the network is left. */
  approved: boolean;
  /** After a failure: the withdrawal may have gone through after all. */
  outcomeUnknown: boolean;
  /** A problem with the typed amount. */
  formError: string | null;
  /** Withdraws the amount as typed. */
  withdrawSome: (amountText: string) => void;
  withdrawEverything: () => void;
  /** Set when the savings pool refused. Repeats the same withdrawal with a new passkey check. */
  retry: (() => void) | null;
  /** Back to the form after a result. */
  reset: () => void;
};

/** `null` means everything. */
type Request = bigint | null;

/**
 * Withdrawing savings: some or all of them, each confirmed with a passkey, then the account reloaded.
 */
export function useWithdrawal(): WithdrawalFlow {
  const { address, stats, refresh } = useAccount();
  const [formError, setFormError] = useState<string | null>(null);
  const [last, setLast] = useState<Request>(null);
  const [approved, setApproved] = useState(false);
  const { state, run, reset } = useAction(async (request: Request) => {
    setApproved(false);
    const onApproved = () => setApproved(true);
    try {
      return await (request === null
        ? withdrawAll(address, onApproved)
        : withdraw(address, request, onApproved));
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
    approved,
    outcomeUnknown: state.status === "failed" && isOutcomeUnknown(state.error),
    reset: () => {
      setFormError(null);
      reset();
    },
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
