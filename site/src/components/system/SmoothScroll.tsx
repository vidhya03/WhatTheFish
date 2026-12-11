"use client";
import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, reduced, ScrollTrigger } from "@/lib/gsap";

let lenis: Lenis | null = null;
export const getLenis = () => lenis;
export function scrollToTop(immediate = true) {
  if (lenis) lenis.scrollTo(0, { immediate, force: true });
  else window.scrollTo({ top: 0, behavior: immediate ? "instant" : "smooth" });
}
export function scrollToEl(el: Element | null, offset = -100) {
  if (!el) return;
  if (lenis) lenis.scrollTo(el as HTMLElement, { offset, duration: 1.2 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reduced() ? "instant" : "smooth" });
}

/** Touch screens: the phone's own scrolling is the smoothest there is, so Lenis only runs with a mouse or trackpad. */
const touchOnly = () => window.matchMedia("(hover: none), (pointer: coarse)").matches;

/** Lenis smooth scroll (mouse and trackpad), driven by GSAP's ticker so ScrollTrigger stays in sync. */
export function SmoothScroll({ paused }: { paused: boolean }) {
  useEffect(() => {
    // the address bar sliding in and out on phones must not re-measure every trigger mid-scroll
    ScrollTrigger.config({ ignoreMobileResize: true });
    if (reduced() || touchOnly()) return;
    const l = new Lenis({ lerp: 0.1, wheelMultiplier: 1, autoRaf: false, syncTouch: false });
    lenis = l;
    l.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); l.destroy(); lenis = null; };
  }, []);
  useEffect(() => {
    if (lenis) { if (paused) lenis.stop(); else lenis.start(); return; }
    // without Lenis, hold the page still behind the preloader
    document.documentElement.style.overflow = paused ? "hidden" : "";
  }, [paused]);
  return null;
}
