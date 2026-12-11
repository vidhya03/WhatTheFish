"use client";
// One straight row of cards that drifts left on its own and loops forever.
// Hover or keyboard focus eases it to a stop; drag, swipe (a flick carries on
// with momentum) or a sideways trackpad scroll moves it by hand; `api.current.step(±1)` jumps a screenful.
// A row too short to fill the width sits still, centred.

import { Children, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import s from "./loop.module.css";

export type LoopRailApi = { step: (dir: number) => void };

export function LoopRail({ children, className, speed = 38, label, api }: {
  children: React.ReactNode; className?: string; speed?: number; label?: string;
  api?: React.RefObject<LoopRailApi | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const n = items.length;
  const [loop, setLoop] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || !n) return;
    const track = el.firstElementChild as HTMLElement;
    const st = { x: 0 };
    let set = 1, cardStep = 1, vel = 0, fling = 0; // fling: px/ms carried on after a drag is let go
    let hover = false, focus = false, drag = false, visible = true;
    const auto = reduced() ? 0 : speed;

    // width of one full set of cards; decides whether the row needs to loop at all
    const measure = () => {
      const first = track.children[0] as HTMLElement;
      const g = parseFloat(getComputedStyle(track).columnGap) || 0;
      cardStep = first.offsetWidth + g;
      set = n * cardStep;
      const want = set - g > el.clientWidth;
      if (want !== loop) { setLoop(want); return false; }
      return true;
    };
    const place = () => {
      if (!loop) { track.style.transform = ""; return; }
      const x = -(((st.x % set) + set) % set);
      track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
    };

    if (!measure()) return;
    place();

    if (api) api.current = {
      step: (dir) => {
        if (!loop) return;
        fling = 0;
        const k =Math.max(1, Math.floor(el.clientWidth / cardStep) - 1);
        gsap.to(st, { x: Math.round((st.x + dir * k * cardStep) / cardStep) * cardStep, duration: reduced() ? 0 : 0.9, ease: "power3.out", overwrite: true });
      },
    };

    const tick = (_t: number, dt: number) => {
      if (!visible || !loop) return;
      if (!drag && fling) {
        st.x += fling * dt;
        fling *= Math.pow(0.94, dt / 16);
        if (Math.abs(fling) < 0.02) fling = 0;
      } else if (!drag && !gsap.isTweening(st)) {
        const target = hover || focus ? 0 : auto;
        vel += (target - vel) * Math.min(1, dt / 600);
        st.x += (vel * dt) / 1000;
      }
      place();
    };
    gsap.ticker.add(tick);

    const ro = new ResizeObserver(() => { if (measure()) place(); });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "120px" });
    io.observe(el);

    // ---- hand control: drag / swipe, sideways wheel, hover and focus pauses
    let x0 = 0, o0 = 0, id = -1, endedAt = 0, lastX = 0, lastT = 0, v = 0;
    const down = (e: PointerEvent) => {
      if (!loop || e.button !== 0) return;
      id = e.pointerId; x0 = lastX = e.clientX; o0 = st.x; lastT = performance.now(); v = 0; fling = 0;
      gsap.killTweensOf(st);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!drag && Math.abs(dx) > 6) { drag = true; el.setPointerCapture(id); el.dataset.drag = ""; }
      if (!drag) return;
      st.x = o0 - dx;
      const now = performance.now(), dt = Math.max(1, now - lastT);
      v = v * 0.6 + (-(e.clientX - lastX) / dt) * 0.4; // smoothed px/ms
      lastX = e.clientX; lastT = now;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!drag) return;
      drag = false; vel = 0; delete el.dataset.drag; endedAt = performance.now();
      // a held-still release does not fling; a flick carries on and eases out
      fling = endedAt - lastT > 80 || reduced() ? 0 : Math.max(-4, Math.min(4, v));
    };
    const click = (e: MouseEvent) => { if (performance.now() - endedAt < 60) { e.preventDefault(); e.stopPropagation(); } };
    const wheel = (e: WheelEvent) => {
      if (!loop || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      gsap.killTweensOf(st);
      fling = 0;
      st.x += e.deltaX;
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") hover = true; };
    const leave = () => { hover = false; };
    const fin = () => { focus = true; };
    const fout = (e: FocusEvent) => { if (!el.contains(e.relatedTarget as Node | null)) focus = false; };
    const noDrag = (e: DragEvent) => e.preventDefault();

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", fin);
    el.addEventListener("focusout", fout);
    el.addEventListener("dragstart", noDrag);
    return () => {
      gsap.ticker.remove(tick);
      gsap.killTweensOf(st);
      ro.disconnect(); io.disconnect();
      if (api) api.current = null;
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", fin);
      el.removeEventListener("focusout", fout);
      el.removeEventListener("dragstart", noDrag);
    };
  }, [n, loop, speed, api]);

  if (!n) return null;
  return (
    <div ref={ref} className={cx(s.stage, !loop && s.still, className)} role="region" aria-roledescription="carousel" aria-label={label}
      data-cursor={loop ? "Drag" : undefined}>
      <div className={s.track}>
        {items.map((item, i) => <div key={`a${i}`} className={s.slot}>{item}</div>)}
        {/* the repeat is decoration for the loop: hidden from screen readers and out of the tab order */}
        {loop && items.map((item, i) => <div key={`b${i}`} className={s.slot} aria-hidden inert>{item}</div>)}
      </div>
    </div>
  );
}
