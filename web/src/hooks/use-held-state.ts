import { useEffect, useState } from "react";
import { FINISH_HOLD } from "@/lib/motion";

/**
 * Keeps showing a "working" state for a moment after it ended, so a progress bar can run full and
 * hold there briefly before the result appears. Returns the state to show, and whether it is in that last moment.
 */
export function useHeldState<T>(state: T, isWorking: (state: T) => boolean): [T, boolean] {
  const [shown, setShown] = useState(state);
  const finishing = isWorking(shown) && !isWorking(state);

  // Everything except the end of the work is shown at once.
  if (!finishing && shown !== state) setShown(state);

  useEffect(() => {
    if (!finishing) return;
    const timer = setTimeout(() => setShown(state), FINISH_HOLD);
    return () => clearTimeout(timer);
  }, [finishing, state]);

  return [shown, finishing];
}
