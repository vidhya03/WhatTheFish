"use client";
// Small motion building blocks shared by every page.

import { useEffect, useRef } from "react";
import { gsap, reduced, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";

/** Children marked data-r rise in, one after another, when the block scrolls into view. */
export function Reveal({ children, className, as: Tag = "div", stagger = 0.08, y = 36, delay = 0, style }: {
  children: React.ReactNode; className?: string; as?: React.ElementType; stagger?: number; y?: number; delay?: number; style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    const el = ref.current!;
    const items = el.querySelectorAll<HTMLElement>(":scope [data-r]");
    const targets = items.length ? items : [el];
    if (reduced()) return;
    gsap.set(targets, { y, opacity: 0 });
    ScrollTrigger.batch(targets as unknown as Element[], {
      start: "top 92%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: 1, stagger, delay, ease: "expo.out", overwrite: true }),
    });
  }, { scope: ref });
  return <Tag ref={ref} className={className} style={style}>{children}</Tag>;
}

/** A big Anton title whose letters climb out of a mask. */
export function SplitTitle({ children, className = "h1", as: Tag = "h1", delay = 0.1, trigger = false }: {
  children: React.ReactNode; className?: string; as?: React.ElementType; delay?: number; trigger?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const split = SplitText.create(ref.current!, { type: "lines,chars", mask: "lines", linesClass: "split-line", autoSplit: true,
      onSplit: (self) => gsap.from(self.chars, {
        yPercent: 110, rotate: 6, duration: 1.1, stagger: 0.022, delay, ease: "expo.out",
        ...(trigger ? { scrollTrigger: { trigger: ref.current!, start: "top 88%", once: true } } : {}),
      }),
    });
    return () => split.revert();
  }, { scope: ref });
  return <Tag ref={ref} className={className}>{children}</Tag>;
}

/** A number that counts to its new value whenever it changes. */
export function CountUp({ value, format = (n: number) => Math.round(n).toLocaleString("en-IN"), duration = 1.4, className }: {
  value: number; format?: (n: number) => string; duration?: number; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const cur = useRef({ v: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) { el.textContent = format(value); cur.current.v = value; return; }
    const t = gsap.to(cur.current, { v: value, duration, ease: "expo.out", onUpdate: () => { el.textContent = format(cur.current.v); } });
    return () => { t.kill(); };
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className={className}>{format(0)}</span>;
}

/** Card that tilts toward the pointer, with a light sweep. */
export function Tilt({ children, className, max = 7, style, ...rest }: { children: React.ReactNode; className?: string; max?: number; style?: React.CSSProperties } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !window.matchMedia("(hover: hover)").matches) return;
    gsap.set(el, { transformPerspective: 900, transformStyle: "preserve-3d" });
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      ry((px - 0.5) * max * 2); rx(-(py - 0.5) * max * 2);
      el.style.setProperty("--mx", `${px * 100}%`); el.style.setProperty("--my", `${py * 100}%`);
    };
    const leave = () => { rx(0); ry(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [max]);
  return <div ref={ref} className={className} style={style} {...rest}>{children}</div>;
}

/** Wrapper that pulls its child toward the pointer. */
export function Magnetic({ children, strength = 0.28 }: { children: React.ReactElement; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !window.matchMedia("(hover: hover)").matches) return;
    const x = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" }), y = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * strength); y((e.clientY - r.top - r.height / 2) * strength); };
    const leave = () => { x(0); y(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [strength]);
  return <span ref={ref} style={{ display: "inline-flex" }}>{children}</span>;
}

/** Scrolling marquee strip. */
export function Marquee({ children, speed = 40, className, depKey = "" }: { children: React.ReactNode; speed?: number; className?: string; depKey?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const box = ref.current!;
    const track = box.firstElementChild as HTMLElement;
    const w = track.scrollWidth / 2;
    // a Web Animation on transform runs on the compositor: no main-thread work per frame
    // (a GSAP loop here would make the browser re-layer the whole page on every frame)
    const anim = track.animate([{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(${-w}px, 0, 0)` }], { duration: (w / speed) * 1000, iterations: Infinity, easing: "linear" });
    anim.pause();
    // only runs while it can be seen
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? anim.play() : anim.pause()), { rootMargin: "60px 0px" });
    io.observe(box);
    return () => { io.disconnect(); anim.cancel(); };
  }, { scope: ref, dependencies: [depKey], revertOnUpdate: true });
  return (
    <div ref={ref} className={className} style={{ overflow: "hidden" }}>
      <div style={{ display: "flex", width: "max-content" }}>{children}{children}</div>
    </div>
  );
}
