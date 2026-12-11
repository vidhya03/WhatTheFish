"use client";
// A soft custom cursor: a dot that follows exactly and a ring that trails behind.
// Over links and buttons the ring grows; elements with data-cursor="Label" show a label.

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import s from "./cursor.module.css";

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setOn(true);
    const d = dot.current!, r = ring.current!;
    gsap.set([d, r], { xPercent: -50, yPercent: -50, opacity: 0 });
    const dx = gsap.quickTo(d, "x", { duration: 0.08, ease: "power3" }), dy = gsap.quickTo(d, "y", { duration: 0.08, ease: "power3" });
    const rx = gsap.quickTo(r, "x", { duration: 0.45, ease: "power3" }), ry = gsap.quickTo(r, "y", { duration: 0.45, ease: "power3" });
    let shown = false, hot: Element | null = null;
    const move = (e: PointerEvent) => {
      if (!shown) { gsap.to([d, r], { opacity: 1, duration: 0.3 }); shown = true; }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      const t = (e.target as Element | null)?.closest?.("a, button, [data-cursor], input[type=range], label, select, summary") ?? null;
      if (t !== hot) {
        hot = t;
        const text = t?.getAttribute("data-cursor") ?? "";
        setLabel(text);
        gsap.to(r, { scale: t ? (text ? 2.6 : 1.7) : 1, duration: 0.45, ease: "power3.out" });
        gsap.to(d, { scale: t ? 0 : 1, duration: 0.3 });
      }
    };
    const leave = () => { gsap.to([d, r], { opacity: 0, duration: 0.3 }); shown = false; };
    const down = () => gsap.to(r, { scale: "-=0.25", duration: 0.15 });
    const up = () => gsap.to(r, { scale: hot ? 1.7 : 1, duration: 0.3 });
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.documentElement.classList.add("has-cursor");
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  if (!on) return <><div ref={dot} hidden /><div ref={ring} hidden /></>;
  return (
    <>
      <div ref={ring} className={s.ring}><span className={s.label}>{label}</span></div>
      <div ref={dot} className={s.dot} />
    </>
  );
}
