"use client";

import { LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { REDUCED, TRANSITION } from "@/lib/motion";

/**
 * Loads the animation library after the first paint. Anything without a transition of its own (the
 * gliding pills) moves on the spring from lib/motion.ts. With reduced motion only fades remain.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <LazyMotion features={() => import("./motion-features").then((module) => module.default)} strict>
      <MotionConfig reducedMotion="user" transition={reduced ? REDUCED.base : TRANSITION.spring}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
