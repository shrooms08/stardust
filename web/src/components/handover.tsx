"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { usePathname } from "next/navigation";
import { Component, type ReactNode, createRef } from "react";
import { EASE, MS, TRANSITION, cubicBezier } from "@/lib/motion";

/**
 * Changing screens crossfades: the new screen rises a few pixels into place while a still picture of
 * the old one fades away over it, in the time the menu's pill takes to glide. The picture cannot be
 * touched, so the new screen is usable at once. The first screen, and every screen with reduced
 * motion, simply appears.
 */
export function PageChange({ children }: { children: ReactNode }) {
  const path = usePathname();
  const reduced = useReducedMotion();
  return (
    <Crossfade path={path} still={reduced === true}>
      {children}
    </Crossfade>
  );
}

type CrossfadeProps = { path: string; still: boolean; children: ReactNode };
type Picture = { copy: HTMLElement; area: DOMRect } | null;

class Crossfade extends Component<CrossfadeProps, { path: string; moved: boolean }> {
  private box = createRef<HTMLDivElement>();
  state = { path: this.props.path, moved: false };

  static getDerivedStateFromProps(props: CrossfadeProps, state: { path: string; moved: boolean }) {
    return props.path === state.path ? null : { path: props.path, moved: true };
  }

  // Before the new screen replaces the old one, take a copy of the old one where it is on screen.
  // The copy's own animations would start again from their beginning, so they are switched off
  // (styles/app.css) and whatever was moving keeps the place and opacity it had.
  getSnapshotBeforeUpdate(previous: CrossfadeProps): Picture {
    const element = this.box.current;
    if (previous.path === this.props.path || this.props.still || !element) return null;
    const copy = element.cloneNode(true) as HTMLElement;
    const copies = copy.querySelectorAll<HTMLElement | SVGElement>("*");
    element.querySelectorAll("*").forEach((each, index) => {
      if (!each.getAnimations().length) return;
      const now = getComputedStyle(each);
      copies[index].style.transform = now.transform;
      copies[index].style.opacity = now.opacity;
    });
    return { copy, area: element.getBoundingClientRect() };
  }

  componentDidUpdate(_: CrossfadeProps, __: unknown, picture: Picture) {
    if (!picture) return;
    const { copy, area } = picture;
    copy.querySelectorAll("[id]").forEach((each) => each.removeAttribute("id"));
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.className = "leaving-screen";
    copy.style.cssText = `left:${area.left}px;top:${area.top}px;width:${area.width}px`;
    document.body.appendChild(copy);
    const fade = copy.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: MS.smallExit,
      easing: cubicBezier(EASE.exit),
      fill: "forwards",
    });
    fade.finished.finally(() => copy.remove());
  }

  render() {
    return (
      <m.div
        key={this.props.path}
        ref={this.box}
        initial={this.state.moved && !this.props.still ? { opacity: 0, y: 6 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={TRANSITION.enter(MS.small)}
      >
        {this.props.children}
      </m.div>
    );
  }
}

/**
 * Hands over from a loading placeholder to what it stood in for: the placeholder fades away on top
 * while the content, already in its place, fades in by itself (`.appear`) or simply shows. Keep it
 * at the same place in both cases, with `ready` telling them apart. With reduced motion the
 * placeholder goes at once, as before.
 */
export function Handover({ ready, children }: { ready: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false} mode="popLayout">
      <m.div
        key={ready ? "ready" : "waiting"}
        exit={
          ready || reduced ? undefined : { opacity: 0, transition: TRANSITION.exit(MS.mediumExit) }
        }
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}
