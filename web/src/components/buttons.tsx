"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { MS } from "@/lib/motion";

/**
 * Takes the place of a button while the network confirms: the button's face (`from`) fades away over
 * the bar, which has already started to fill. It never shows a finished bar early.
 */
export function ProgressBar({ complete, from }: { complete: boolean; from?: ReactNode }) {
  return (
    <>
      <div
        className={`btn block first track ${complete ? "complete" : ""}`}
        role="progressbar"
        aria-label="Confirming on Stellar"
      >
        <span className="fill" />
        {from && (
          <span className="was" aria-hidden="true">
            {from}
          </span>
        )}
      </div>
      <p className="note center">Confirming on Stellar</p>
    </>
  );
}

/** A button to press and hold, with a finger, a mouse, or the space or enter key. */
export function HoldButton({
  children,
  heldText,
  onHeld,
}: {
  children: ReactNode;
  /** Shown once it was held long enough. */
  heldText: string;
  onHeld: () => void;
}) {
  const [state, setState] = useState<"idle" | "holding" | "held">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const waitingForRelease = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    if (state !== "idle") return;
    setState("holding");
    timer.current = setTimeout(() => {
      setState("held");
      // Safari opens the passkey prompt only in answer to a finished tap, so there the finger has to
      // lift first. Everywhere else the prompt opens at once.
      if (navigator.userActivation?.isActive === false) waitingForRelease.current = true;
      else onHeld();
    }, MS.pressHold);
  };
  const release = () => {
    clearTimeout(timer.current);
    if (waitingForRelease.current) {
      waitingForRelease.current = false;
      onHeld();
    }
    setState((current) => (current === "holding" ? "idle" : current));
  };

  return (
    <button
      type="button"
      className={`btn block first hold ${state === "idle" ? "" : state}`}
      onPointerDown={(event) => {
        if (event.button === 0) press();
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) press();
      }}
      onKeyUp={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="fill" />
      <span aria-live="polite">{state === "held" ? heldText : children}</span>
    </button>
  );
}
