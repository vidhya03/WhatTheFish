"use client";
// One row of cards standing on a wide circular arc: the middle card rides
// highest, the ones toward the edges dip and lean out, like cards on the rim
// of a slow wheel (each pivots on its bottom edge, so they fan apart and never
// collide). The row drifts on its own and loops forever. Hover or keyboard focus
// eases it to a stop; drag, swipe or a sideways trackpad scroll spins it by
// hand. A row too short to fill the width sits still, centred on the arc.

import { Children, useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import s from "./arc.module.css";

export function ArcRail({ children, className, speed = 46, gap = 18, label }: {
  children: React.ReactNode; className?: string; speed?: number; gap?: number; label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const n = items.length;
  // copies: how many times the row is repeated so the loop never shows a gap (0 = still, centred)
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el || !n) return;
    const slots = Array.from(el.querySelectorAll<HTMLElement>(":scope > [data-slot]"));
    const st = { offset: 0 };
    let w = 0, R = 1, S = 1, L = 1, limit = 0, vel = 0, ready = false;
    let hover = false, focus = false, drag = false, visible = true;
    const still = copies === 0;
    const auto = reduced() ? 0 : speed;

    const layout = () => {
      w = el.clientWidth;
      const cw = slots[0].offsetWidth;
      S = cw + gap;
      R = Math.max(700, w * 1.35);
      limit = R * Math.asin(Math.min(1, (w / 2 + cw) / R)); // arc length still on screen, plus a card
      const want = n * S <= w - gap * 2 ? 0 : Math.max(1, Math.ceil((2 * limit + S) / (n * S)));
      if (want !== copies) { setCopies(want); return false; }
      L = slots.length * S;
      // equal card heights, then a stage tall enough for the dip and lean at the edges
      slots.forEach((x) => (x.style.height = ""));
      const h = Math.max(...slots.map((x) => x.offsetHeight));
      slots.forEach((x) => (x.style.height = `${h}px`));
      const span = still ? Math.min(w / 2, (n * S) / 2) : w / 2;
      const te = Math.asin(Math.min(1, span / R));
      const drop = h + R * (1 - Math.cos(te)) + (still ? (cw / 2) * Math.sin(te) : 0); // lowest point still on screen
      el.style.setProperty("--arc-h", `${Math.ceil(drop)}px`);
      if (!ready && !still) { st.offset = -Math.floor((w / 2 - cw / 2) / S) * S; ready = true; } // first card at the left
      return true;
    };

    const place = () => {
      for (let i = 0; i < slots.length; i++) {
        let p: number;
        if (still) p = (i - (n - 1) / 2) * S;
        else { p = (((i * S - st.offset) % L) + L) % L; if (p >= L / 2) p -= L; }
        const x = slots[i];
        if (Math.abs(p) > limit) { x.style.visibility = "hidden"; continue; }
        const th = p / R;
        x.style.visibility = "";
        x.style.transform = `translate3d(${(R * Math.sin(th)).toFixed(2)}px, ${(R * (1 - Math.cos(th))).toFixed(2)}px, 0) rotate(${th.toFixed(4)}rad)`;
      }
    };

    if (!layout()) return;
    place();
    el.dataset.on = "";

    const tick = (_t: number, dt: number) => {
      if (!visible || still) return;
      if (!drag) {
        const target = hover || focus ? 0 : auto;
        vel += (target - vel) * Math.min(1, dt / 650);
        st.offset += (vel * dt) / 1000;
      }
      place();
    };
    gsap.ticker.add(tick);

    const ro = new ResizeObserver(() => { if (layout()) place(); });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "120px" });
    io.observe(el);

    // ---- hand control: drag / swipe, sideways wheel, hover and focus pauses
    let x0 = 0, o0 = 0, id = -1, lastX = 0, lastT = 0, v = 0, endedAt = 0;
    const down = (e: PointerEvent) => {
      if (still || e.button !== 0) return;
      id = e.pointerId; x0 = lastX = e.clientX; o0 = st.offset; lastT = e.timeStamp; v = 0;
      gsap.killTweensOf(st);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!drag && Math.abs(dx) > 6) { drag = true; el.setPointerCapture(id); el.dataset.drag = ""; }
      if (!drag) return;
      st.offset = o0 - dx;
      const dt = Math.max(1, e.timeStamp - lastT);
      v = v * 0.6 + ((-(e.clientX - lastX) / dt) * 1000) * 0.4;
      lastX = e.clientX; lastT = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!drag) return;
      drag = false; delete el.dataset.drag; endedAt = performance.now();
      vel = gsap.utils.clamp(-2600, 2600, v); // glide, then ease back to the drift
    };
    const click = (e: MouseEvent) => { if (performance.now() - endedAt < 60) { e.preventDefault(); e.stopPropagation(); } };
    const wheel = (e: WheelEvent) => {
      if (still || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      gsap.killTweensOf(st);
      st.offset += e.deltaX;
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") hover = true; };
    const leave = () => { hover = false; };
    const fin = (e: FocusEvent) => {
      focus = true;
      if (still) return;
      const slot = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]");
      const i = slot ? slots.indexOf(slot) : -1;
      if (i < 0) return;
      let p = (((i * S - st.offset) % L) + L) % L; if (p >= L / 2) p -= L;
      if (Math.abs(p) > S * 0.5) gsap.to(st, { offset: st.offset + p, duration: 0.9, ease: "tide", overwrite: true });
    };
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
  }, [n, copies, speed, gap]);

  if (!n) return null;
  const sets = Math.max(1, copies);
  return (
    <div ref={ref} className={cx(s.stage, copies === 0 && s.still, className)} role="region" aria-roledescription="carousel" aria-label={label}
      data-cursor={copies === 0 ? undefined : "Drag"}>
      {Array.from({ length: sets }, (_, k) => items.map((item, i) => (
        // the repeats are decoration for the loop: hidden from screen readers and out of the tab order
        <div key={`${k}-${i}`} className={s.slot} data-slot aria-hidden={k > 0 || undefined} inert={k > 0}>{item}</div>
      )))}
    </div>
  );
}
