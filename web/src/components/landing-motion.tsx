"use client";

import { useEffect, useLayoutEffect } from "react";

/**
 * Runs in the page right after the headline, before the first paint: it finds which words share a
 * line, so the opening raises the headline line by line. It writes a small stylesheet rather than
 * touching the headline itself, which React still has to hydrate.
 */
export const LINES_SCRIPT = `(function(){try{var h=document.currentScript.previousElementSibling,w=h.querySelectorAll(".w"),c="",l=-1,t=null;for(var i=0;i<w.length;i++){var y=w[i].offsetTop;if(y!==t){t=y;l++}c+=".tag>span:nth-child("+(i+1)+") .w>span{--l:"+l+"}"}c+=".lhero{--lines:"+(l+1)+"}";var s=document.createElement("style");s.textContent=c;document.head.appendChild(s)}catch(e){}})()`;

/** Gives each word of `heading` the number of its line, counted from 0, and returns how many lines. */
function markLines(heading: Element | null): number {
  let line = -1;
  let top: number | null = null;
  for (const word of heading?.querySelectorAll<HTMLElement>(".w") ?? []) {
    if (word.offsetTop !== top) {
      top = word.offsetTop;
      line++;
    }
    word.style.setProperty("--l", String(line));
  }
  return line + 1;
}

/**
 * The landing page's motion that needs a script. Everything it hides, it hides only after it runs, so
 * a page whose scripts fail or arrive late is complete and still. It sets no timers: each effect
 * waits for scrolling, the pointer or an element entering the screen, so a hidden tab does nothing.
 */
export function LandingMotion() {
  // When the landing page appears without a reload (after signing out), lines are found here instead
  // of by LINES_SCRIPT. This runs before the browser paints.
  useLayoutEffect(() => {
    const heading = document.querySelector(".lp .tag");
    const lines = markLines(heading);
    heading?.parentElement?.style.setProperty("--lines", String(lines));
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp");
    const menu = document.querySelector<HTMLElement>(".lmenu");
    if (!root || !menu) return;
    const moving = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stops = [revealOnEntry(root), followMenu(menu, root)];
    if (moving && !CSS.supports("animation-timeline: view()")) stops.push(scrubWithScroll(root));
    if (moving && matchMedia("(hover: hover) and (pointer: fine)").matches) {
      stops.push(followPointer(root));
    }
    return () => stops.forEach((stop) => stop());
  }, []);

  return null;
}

/** Plays each `[data-rv]` element's entrance once, when it comes into view. */
function revealOnEntry(root: HTMLElement): () => void {
  const items = [...root.querySelectorAll<HTMLElement>("[data-rv]")];
  // What is already on screen, or above it, stays as it is: it must not vanish and come back.
  for (const item of items) {
    if (item.getBoundingClientRect().top < innerHeight) item.classList.add("seen");
  }
  root.classList.add("lm");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        markLines(entry.target);
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0 },
  );
  for (const item of items) if (!item.classList.contains("seen")) observer.observe(item);
  return () => observer.disconnect();
}

/** Tightens the floating menu once the page has scrolled, and marks the section being read. */
function followMenu(menu: HTMLElement, root: HTMLElement): () => void {
  let frame = 0;
  const update = () => {
    frame = 0;
    menu.classList.toggle("scrolled", scrollY > 24);
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  addEventListener("scroll", onScroll, { passive: true });

  const links = [...menu.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]')];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const link = links.find((each) => each.hash === `#${entry.target.id}`);
        if (entry.isIntersecting) link?.setAttribute("aria-current", "true");
        else link?.removeAttribute("aria-current");
      }
    },
    { rootMargin: "-40% 0px -55% 0px" },
  );
  for (const link of links) {
    const section = root.querySelector(link.hash);
    if (section) observer.observe(section);
  }
  return () => {
    removeEventListener("scroll", onScroll);
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * For browsers without scroll-driven animations: tells the same CSS animations how far each
 * `[data-tl]` element has travelled through the screen, at most once a frame and only on scroll.
 * `--p` runs from 0 (just below the screen) to 1 (just gone above it); `--px` covers only the part
 * where the element leaves upward.
 */
function scrubWithScroll(root: HTMLElement): () => void {
  const subjects = [...root.querySelectorAll<HTMLElement>("[data-tl]")];
  let frame = 0;
  const update = () => {
    frame = 0;
    const height = innerHeight;
    const boxes = subjects.map((subject) => subject.getBoundingClientRect());
    subjects.forEach((subject, index) => {
      const box = boxes[index];
      if (box.bottom < -height || box.top > 2 * height) return;
      subject.style.setProperty(
        "--p",
        clamp((height - box.top) / (height + box.height)).toFixed(4),
      );
      if (subject.dataset.tl === "exit") {
        subject.style.setProperty("--px", clamp((height - box.bottom) / height).toFixed(4));
      }
    });
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  root.classList.add("lm-sl");
  addEventListener("scroll", onScroll, { passive: true });
  // Measures again whenever the page's layout settles or changes, which also covers the window's size.
  const resized = new ResizeObserver(onScroll);
  resized.observe(root);
  return () => {
    removeEventListener("scroll", onScroll);
    resized.disconnect();
    cancelAnimationFrame(frame);
  };
}

/** How near the pointer has to be, and how far things move. */
const MAGNET = { reach: 90, pull: 0.14, most: 6 };
const DRIFT = { reach: 90, most: 9 };

/**
 * With a mouse or trackpad only: the main button leans toward the pointer, and specks of dust near
 * it step aside. The spring back is a CSS transition (styles/motion.css).
 */
function followPointer(root: HTMLElement): () => void {
  const magnet = root.querySelector<HTMLButtonElement>(".cta .btn.w");
  const pushed = new Map<HTMLElement, [number, number]>();
  let x = 0;
  let y = 0;
  let frame = 0;

  const update = () => {
    frame = 0;
    if (magnet) {
      const box = magnet.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const near =
        !magnet.disabled &&
        Math.abs(dx) < box.width / 2 + MAGNET.reach &&
        Math.abs(dy) < box.height / 2 + MAGNET.reach;
      const lean = (d: number) => Math.max(-MAGNET.most, Math.min(MAGNET.most, d * MAGNET.pull));
      magnet.style.setProperty("--mx", near ? `${lean(dx).toFixed(1)}px` : "0px");
      magnet.style.setProperty("--my", near ? `${lean(dy).toFixed(1)}px` : "0px");
    }

    // Only the section under the pointer: a few dozen specks at most.
    const section = document.elementFromPoint(x, y)?.closest(".lhero, .lwrap, .ldark");
    const specks = section ? [...section.querySelectorAll<HTMLElement>(".dust i")] : [];
    const boxes = specks.map((speck) => speck.getBoundingClientRect());
    const moves: [HTMLElement, [number, number] | null][] = [];
    specks.forEach((speck, index) => {
      const [ox, oy] = pushed.get(speck) ?? [0, 0];
      const dx = boxes[index].left + boxes[index].width / 2 - ox - x;
      const dy = boxes[index].top + boxes[index].height / 2 - oy - y;
      const distance = Math.hypot(dx, dy);
      if (distance < DRIFT.reach && distance > 0) {
        const push = (1 - distance / DRIFT.reach) * DRIFT.most;
        moves.push([speck, [(dx / distance) * push, (dy / distance) * push]]);
      } else if (pushed.has(speck)) {
        moves.push([speck, null]);
      }
    });
    for (const speck of pushed.keys()) if (!specks.includes(speck)) moves.push([speck, null]);
    for (const [speck, shift] of moves) {
      if (shift) {
        pushed.set(speck, shift);
        speck.style.translate = `${shift[0].toFixed(1)}px ${shift[1].toFixed(1)}px`;
      } else {
        pushed.delete(speck);
        speck.style.translate = "";
      }
    }
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(update);
  };
  const onLeave = () => {
    x = -1e4;
    y = -1e4;
    if (!frame) frame = requestAnimationFrame(update);
  };
  addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    cancelAnimationFrame(frame);
  };
}
