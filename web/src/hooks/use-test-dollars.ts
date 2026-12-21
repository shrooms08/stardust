import { explainTestDollars, testDollarsArrived } from "@/lib/messages";
import { claimTestDollars } from "@/lib/test-dollars";
import { useAccount } from "./use-account";
import { type Action, useAction } from "./use-action";

/** Gets test dollars. The result says in plain words what happened, also when it was refused. */
export function useTestDollars(): Action<[], { sent: boolean; message: string }> {
  const { address, refresh } = useAccount();
  return useAction(async () => {
    const refusal = await claimTestDollars(address);
    if (refusal) return { sent: false, message: explainTestDollars(refusal) };
    await refresh();
    return { sent: true, message: testDollarsArrived() };
  });
}
