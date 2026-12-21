import { useEffect, useState } from "react";

const HOLD_MS = 260;

/**
 * Keeps showing a "working" state for a moment after it ended, so a progress bar can run full before
 * the result appears. Returns the state to show, and whether it is in that last moment.
 */
export function useHeldState<T>(state: T, isWorking: (state: T) => boolean): [T, boolean] {
  const [shown, setShown] = useState(state);
  const finishing = isWorking(shown) && !isWorking(state);

  // Everything except the end of the work is shown at once.
  if (!finishing && shown !== state) setShown(state);

  useEffect(() => {
    if (!finishing) return;
    const timer = setTimeout(() => setShown(state), HOLD_MS);
    return () => clearTimeout(timer);
  }, [finishing, state]);

  return [shown, finishing];
}
