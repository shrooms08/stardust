"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { MS, REDUCED, TRANSITION } from "@/lib/motion";
import { Icon } from "./icon";

type SheetProps = {
  label: string;
  /** Null while money is on its way, when the sheet cannot be closed. */
  onClose: (() => void) | null;
  /** Shares its shape with the element on the page that has the same id, and grows out of it. */
  layoutId?: string;
  /** The passkey moment: shown on top of the sheet, or by only darkening the page behind it. */
  passkey?: "on-top" | "behind" | null;
  /** Changes whenever the sheet's content may change size, so the sheet then eases to its new size. */
  size: string;
  children: ReactNode;
};

/** A sheet at the bottom of the screen. Keep it mounted and switch `open`, so it can animate out. */
export function Sheet({ open, ...props }: SheetProps & { open: boolean }) {
  return <AnimatePresence>{open && <SheetLayer key="sheet" {...props} />}</AnimatePresence>;
}

/** A native modal dialog: it traps focus, closes with Escape and makes the page behind inert. */
function SheetLayer({ label, onClose, layoutId, passkey = null, size, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  // The sheet and the dim behind it arrive together and leave together
  const reduced = useReducedMotion();
  const arrive = reduced ? REDUCED.sheet : TRANSITION.enter(MS.medium);
  const leave = reduced ? REDUCED.exit : TRANSITION.exit(MS.mediumExit);
  const fadeIn = reduced ? REDUCED.base : TRANSITION.enter(MS.small);
  const fadeOut = reduced ? REDUCED.exit : TRANSITION.exit(MS.smallExit);

  // Opened before the first paint, so the sheet is measured where it will sit
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Start on the sheet itself, so no button lights up as if it had been chosen.
    sheet.current?.focus({ preventScroll: true });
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
        animate={{ opacity: passkey === "behind" ? 0.84 : 0.56 }}
        transition={reduced ? REDUCED.base : arrive}
        exit={{ opacity: 0, transition: leave }}
        onClick={() => onClose?.()}
      />
      {/* The rise in and out is on a layer of its own: on the sheet it would fight the measuring that
          lets the sheet change size between steps and grow out of a card. */}
      <m.div
        className="sheet-rise"
        initial={layoutId ? false : { y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: passkey === "on-top" ? 0.5 : 1 }}
        exit={layoutId ? undefined : { y: 48, opacity: 0, transition: leave }}
        transition={arrive}
      >
        <m.div
          ref={sheet}
          tabIndex={-1}
          className="sheet"
          layoutId={layoutId}
          layout
          // Measured only when the content changes, not on every render, so nothing nudges it mid-rise
          layoutDependency={size}
          style={{ borderRadius: 32 }}
          exit={layoutId ? { opacity: 0, transition: reduced ? REDUCED.sheet : leave } : undefined}
          transition={arrive}
        >
          {children}
        </m.div>
      </m.div>
      <AnimatePresence>
        {passkey === "on-top" && (
          <m.div
            key="passkey"
            className="fingerprint"
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={fadeIn}
            exit={{ opacity: 0, transition: fadeOut }}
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
  const reduced = useReducedMotion();
  return (
    <m.div
      key={name}
      layout="position"
      className={`sheet-body ${result ? "result" : ""}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reduced ? REDUCED.step : TRANSITION.enter(MS.small)}
    >
      {children}
    </m.div>
  );
}
