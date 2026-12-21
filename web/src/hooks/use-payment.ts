import { useState } from "react";
import {
  type SaveStatus,
  explainAmountProblem,
  explainRecipientProblem,
  explainSaveStatus,
  isOutcomeUnknown,
} from "@/lib/messages";
import { type PaymentPreview, parseAmount, previewPayment } from "@/lib/money";
import { checkRecipient, shortAddress } from "@/lib/recipient";
import { pay } from "@/lib/stardust";
import { useAccount } from "./use-account";
import { useAction } from "./use-action";

export type Payee = { name: string; address: string };
type Order = { payee: Payee; amount: bigint };

export type PaymentStep =
  | { step: "choose" }
  /** Waiting for a yes. `canPay` is false when the balance is too low for the payment itself. */
  | { step: "confirm"; payee: Payee; preview: PaymentPreview; canPay: boolean }
  /** `approved` turns true when the passkey check is done and only the network is left. */
  | { step: "paying"; payee: Payee; preview: PaymentPreview; approved: boolean }
  /** What really happened, from the contract. `notSaved` says why nothing was saved. */
  | {
      step: "done";
      payee: Payee;
      hash: string;
      paid: bigint;
      saved: bigint;
      status: SaveStatus;
      notSaved: string | null;
    }
  /** `unknown` means the payment may have gone through after all. */
  | { step: "failed"; payee: Payee; message: string; unknown: boolean };

export type Payment = {
  /** False until the balance is known. */
  ready: boolean;
  current: PaymentStep;
  /** A problem with what was typed in the "someone else" form. */
  formError: string | null;
  /** Step 1 for a shop. */
  chooseShop: (payee: Payee, price: bigint) => void;
  /** Step 1 for someone else, with the text as typed. */
  chooseOther: (addressText: string, amountText: string) => void;
  /** Step 2: asks for the passkey and pays. */
  confirm: () => Promise<void>;
  /** Back to the start, for "Cancel" and "Pay again". */
  startOver: () => void;
};

/** The whole payment flow: choose, confirm, pay, result. */
export function usePayment(): Payment {
  const { address, balance, refresh } = useAccount();
  const [order, setOrder] = useState<Order | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const payment = useAction(async ({ payee, amount }: Order) => {
    setApproved(false);
    try {
      return await pay(address, payee.address, amount, () => setApproved(true));
    } finally {
      void refresh(); // also after a failure, because the outcome may be unknown
    }
  });

  const choose = (next: Order) => {
    setFormError(null);
    payment.reset();
    setOrder(next);
  };

  return {
    ready: balance !== null,
    current: describeStep(order, balance, payment.state, approved),
    formError,
    chooseShop: (payee, price) => choose({ payee, amount: price }),
    chooseOther: (addressText, amountText) => {
      const recipient = checkRecipient(addressText, address);
      if (!recipient.ok) return setFormError(explainRecipientProblem(recipient.problem));
      const parsed = parseAmount(amountText);
      if (!parsed.ok) return setFormError(explainAmountProblem(parsed.problem));
      const payee = { name: shortAddress(recipient.address), address: recipient.address };
      choose({ payee, amount: parsed.amount });
    },
    confirm: async () => {
      if (order) await payment.run(order);
    },
    startOver: () => {
      payment.reset();
      setOrder(null);
    },
  };
}

function describeStep(
  order: Order | null,
  balance: bigint | null,
  state: ReturnType<typeof useAction<[Order], Awaited<ReturnType<typeof pay>>>>["state"],
  approved: boolean,
): PaymentStep {
  if (!order || balance === null) return { step: "choose" };
  const { payee, amount } = order;
  const preview = previewPayment(amount, balance);
  switch (state.status) {
    case "idle":
      return { step: "confirm", payee, preview, canPay: preview.outcome !== "balance_too_low" };
    case "working":
      return { step: "paying", payee, preview, approved };
    case "done":
      return { step: "done", payee, ...state.result, notSaved: explainSaveStatus(state.result.status) };
    case "failed":
      return {
        step: "failed",
        payee,
        message: state.message,
        unknown: isOutcomeUnknown(state.error),
      };
  }
}
