"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ReactNode, useEffect, useRef } from "react";
import { Icon } from "./icon";

type SheetProps = {
  label: string;
  /** Null while money is on its way, when the sheet cannot be closed. */
  onClose: (() => void) | null;
  /** Shares its shape with the element on the page that has the same id, and grows out of it. */
  layoutId?: string;
  /** Shows the passkey moment on top. */
  waitingForPasskey?: boolean;
  children: ReactNode;
};

/** A sheet at the bottom of the screen. Keep it mounted and switch `open`, so it can animate out. */
export function Sheet({ open, ...props }: SheetProps & { open: boolean }) {
  return <AnimatePresence>{open && <SheetLayer key="sheet" {...props} />}</AnimatePresence>;
}

/** A native modal dialog: it traps focus, closes with Escape and makes the page behind inert. */
function SheetLayer({ label, onClose, layoutId, waitingForPasskey = false, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="sheet-layer"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        // Some browsers close on a second Escape no matter what. Stay open while money moves.
        if (dialog.current?.isConnected && !onClose) dialog.current.showModal();
      }}
    >
      <m.div
        className="dim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.56 }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        onClick={() => onClose?.()}
      />
      <m.div
        className="sheet"
        layoutId={layoutId}
        layout
        style={{ borderRadius: 32 }}
        initial={layoutId ? false : { y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: waitingForPasskey ? 0.5 : 1 }}
        exit={layoutId ? { opacity: 0 } : { y: 48, opacity: 0, transition: { duration: 0.18 } }}
        transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {children}
      </m.div>
      <AnimatePresence>
        {waitingForPasskey && (
          <m.div
            key="passkey"
            className="fingerprint"
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
          >
            <span>
              <Icon name="fingerprint" size={40} />
            </span>
            Waiting for your fingerprint
          </m.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

/** One step inside a sheet. Changing `name` fades to the new step while the sheet changes size. */
export function SheetStep({
  name,
  result = false,
  children,
}: {
  name: string;
  result?: boolean;
  children: ReactNode;
}) {
  return (
    <m.div
      key={name}
      layout="position"
      className={`sheet-body ${result ? "result" : ""}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </m.div>
  );
}
