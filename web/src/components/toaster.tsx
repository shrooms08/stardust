"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { MS, REDUCED, TOAST_MS, TRANSITION } from "@/lib/motion";
import { Icon } from "./icon";

export type ToastKind = "ok" | "saved" | "error";
type Toast = { id: number; kind: ToastKind; text: string };

const ToastContext = createContext<(kind: ToastKind, text: string) => void>(() => undefined);

/** Shows a short message under the bar. A new one takes the place of the last. */
export const useToast = () => useContext(ToastContext);

/**
 * Shows one toast at a time. The column of the app moves down to make room for it, so it never covers
 * the greeting, the address or the balance.
 */
export function Toaster({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const reduced = useReducedMotion();
  const show = useCallback((kind: ToastKind, text: string) => {
    setToast((last) => ({ id: (last?.id ?? 0) + 1, kind, text }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      <div className="toaster" role="status" aria-live="polite">
        <AnimatePresence mode="wait">
          {toast && (
            <m.div
              key={toast.id}
              className={`toast ${toast.kind === "error" ? "err" : ""} ${toast.kind === "saved" ? "pglow" : ""}`}
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={reduced ? REDUCED.base : TRANSITION.enter(MS.small)}
              exit={{
                y: -16,
                opacity: 0,
                transition: reduced ? REDUCED.exit : TRANSITION.exit(MS.smallExit),
              }}
            >
              {toast.kind === "error" ? (
                <Icon name="warning" size={18} />
              ) : (
                <span className={`dot ${toast.kind === "saved" ? "prism" : ""}`} />
              )}
              {toast.text}
            </m.div>
          )}
        </AnimatePresence>
      </div>
      <div className={`col ${toast ? "making-room" : ""}`}>{children}</div>
    </ToastContext>
  );
}
