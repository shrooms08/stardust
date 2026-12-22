"use client";

import { useEffect, useLayoutEffect } from "react";
import { STARDUST, approach } from "@/lib/motion";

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

/**
 * Plays each `[data-rv]` element's entrance once, as it comes into view: a little before it reaches the
 * screen, so it has finished while still comfortably in view.
 */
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
    { threshold: 0, rootMargin: "0px 0px 12% 0px" },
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

/** How near the pointer has to be, and how far the button moves. */
const MAGNET = { reach: 90, pull: 0.14, most: 6 };

/**
 * With a mouse or trackpad only: the main button leans toward the pointer, a little behind it, and
 * eases back to rest when the pointer leaves. It follows the clock, so it is the same at any frame
 * rate, and draws only while it is moving. The stardust's own pointer effects are in star-layer.tsx.
 */
function followPointer(root: HTMLElement): () => void {
  const magnet = root.querySelector<HTMLButtonElement>(".cta .btn.w");
  let x = 0;
  let y = 0;
  let mx = 0;
  let my = 0;
  let frame = 0;
  let last = 0;

  const update = (now: number) => {
    frame = 0;
    if (!magnet) return;
    // Where the pointer is measured against the button at rest, so its own lean does not feed back
    const box = magnet.getBoundingClientRect();
    const dx = x - (box.left - mx + box.width / 2);
    const dy = y - (box.top - my + box.height / 2);
    const near =
      !magnet.disabled &&
      Math.abs(dx) < box.width / 2 + MAGNET.reach &&
      Math.abs(dy) < box.height / 2 + MAGNET.reach;
    const lean = (d: number) => Math.max(-MAGNET.most, Math.min(MAGNET.most, d * MAGNET.pull));
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    const tx = near ? lean(dx) : 0;
    const ty = near ? lean(dy) : 0;
    mx = approach(mx, tx, dt, STARDUST.magnet);
    my = approach(my, ty, dt, STARDUST.magnet);
    const settled = Math.abs(mx - tx) < 0.05 && Math.abs(my - ty) < 0.05;
    if (settled) {
      mx = tx;
      my = ty;
    }
    magnet.style.setProperty("--mx", `${mx.toFixed(2)}px`);
    magnet.style.setProperty("--my", `${my.toFixed(2)}px`);
    if (settled) last = 0;
    else frame = requestAnimationFrame(update);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(update);
  };
  addEventListener("pointermove", onMove, { passive: true });
  return () => {
    removeEventListener("pointermove", onMove);
    cancelAnimationFrame(frame);
  };
}
