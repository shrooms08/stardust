"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Loads the animation library after the first paint. With reduced motion only fades remain. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={() => import("./motion-features").then((module) => module.default)} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
