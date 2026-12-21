import { useCallback, useRef, useState } from "react";
import { explainError } from "@/lib/messages";

export type ActionState<T> =
  | { status: "idle" }
  | { status: "working" }
  | { status: "done"; result: T }
  /** `message` is for the user. `error` is for deciding what to offer next. */
  | { status: "failed"; message: string; error: unknown };

export type Action<Args extends unknown[], T> = {
  state: ActionState<T>;
  run: (...args: Args) => Promise<void>;
  reset: () => void;
};

/**
 * Runs something slow behind a button. While it is working, further calls are ignored, so a double
 * click cannot send two transactions. Full error details go to the browser console.
 */
export function useAction<Args extends unknown[], T>(
  action: (...args: Args) => Promise<T>,
  explain: (error: unknown) => string = explainError,
): Action<Args, T> {
  const [state, setState] = useState<ActionState<T>>({ status: "idle" });
  const working = useRef(false);

  const run = async (...args: Args) => {
    if (working.current) return;
    working.current = true;
    setState({ status: "working" });
    try {
      setState({ status: "done", result: await action(...args) });
    } catch (error) {
      console.error(error);
      setState({ status: "failed", message: explain(error), error });
    } finally {
      working.current = false;
    }
  };

  const reset = useCallback(() => {
    if (!working.current) setState({ status: "idle" });
  }, []);

  return { state, run, reset };
}
