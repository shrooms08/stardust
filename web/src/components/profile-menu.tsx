"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@/hooks/use-wallet";
import { Address } from "./activity-row";
import { Icon } from "./icon";
import { Sheet, SheetStep } from "./sheet";

/** The round button on Home, its menu, and the question before signing out. */
export function ProfileMenu({ address }: { address: string }) {
  const { signOut } = useWallet();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root}>
      <button
        ref={button}
        type="button"
        className="rnd"
        aria-label="Profile menu"
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen(!open)}
      >
        <Icon name="person" />
      </button>
      {open && (
        <div id="profile-menu" className="profile appear">
          <div className="mono">
            <Address value={address} />
          </div>
          <button
            type="button"
            onClick={() => {
              button.current?.focus(); // where the focus returns to when the sheet closes
              setOpen(false);
              setAsking(true);
            }}
          >
            Sign out
          </button>
        </div>
      )}
      <Sheet open={asking} label="Sign out" size="ask" onClose={() => setAsking(false)}>
        <SheetStep name="ask">
          <h2>Sign out?</h2>
          <p className="note lg">
            This browser will forget your wallet. Your money stays in it. You need your passkey to
            sign back in, so do not delete the passkey from your device.
          </p>
          <button
            className="btn block first"
            disabled={signOut.state.status === "working"}
            onClick={() => {
              router.replace("/");
              void signOut.run();
            }}
          >
            Yes, sign out
          </button>
          <button className="btn q block" onClick={() => setAsking(false)}>
            Cancel
          </button>
        </SheetStep>
      </Sheet>
    </div>
  );
}
