"use client";
// Small pieces the fisherman app shares: a rubber stamp that slams down, a live
// freshness ring that follows a slider, an entrance wrapper, and the simulated
// GPS track of a boat that is still out at sea.

import { useRef } from "react";
import { gsap, reduced, useGSAP } from "@/lib/gsap";
import type { TripLike } from "@/components/ui/TripMap";
import s from "./fisherman.module.css";

/** Rubber stamp: CERTIFIED, BLOCKED, REJECTED, SETTLED... slams in when it mounts. */
export function Stamp({ text, sub, tone = "fresh", className, delay = 0.35 }: { text: string; sub?: string; tone?: "fresh" | "bad" | "blue" | "ink"; className?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    gsap.fromTo(ref.current, { scale: 2.6, opacity: 0, rotation: -28 }, { scale: 1, opacity: 0.94, rotation: -9, duration: 0.45, ease: "back.out(2.4)", delay });
  }, { scope: ref, dependencies: [text] , revertOnUpdate: true });
  return (
    <span ref={ref} className={`${s.stamp} ${s["st_" + tone]} ${className ?? ""}`} role="img" aria-label={sub ? `${text}: ${sub}` : text}>
      <span className={s.stampText}>{text}</span>
      {sub && <span className={s.stampSub}>{sub}</span>}
    </span>
  );
}

export const scoreColor = (n: number) => (n >= 95 ? "var(--fresh)" : n >= 90 ? "var(--good)" : "var(--bad)");
export const scoreBand = (n: number) => (n >= 95 ? "fresh" : n >= 90 ? "good" : "not fresh");

/** Freshness ring that tracks a slider without restarting from zero. */
export function LiveRing({ score, size = 128, stroke = 10 }: { score: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const col = scoreColor(score);
  return (
    <div className={s.ring} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)} style={{ transition: "stroke-dashoffset .35s cubic-bezier(.16,1,.3,1), stroke .35s" }} />
        {/* the 90 gate */}
        <line x1={size / 2 + r - stroke} x2={size / 2 + r + stroke} y1={size / 2} y2={size / 2} stroke="var(--ink)" strokeWidth="2"
          transform={`rotate(${0.9 * 360} ${size / 2} ${size / 2})`} />
      </svg>
      <div className={s.ringIn}>
        <span className={s.ringNum} style={{ fontSize: size * 0.34 }}>{score}</span>
        <span className={s.ringLabel} style={{ color: col }}>{scoreBand(score)}</span>
      </div>
    </div>
  );
}

/** Children rise in one after another when the block mounts (used when a tab opens). */
export function Enter({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    gsap.from(ref.current!.querySelectorAll(":scope > *"), { y: 34, opacity: 0, duration: 1, stagger: 0.07, ease: "expo.out", clearProps: "transform,opacity" });
  }, { scope: ref });
  return <div ref={ref} className={className}>{children}</div>;
}

/** Where a boat still at sea has been so far: heading out from the kuppam, a little wobble. */
export function simulatedTrack(base: { kuppam: string; lat0: number; lng0: number }, hoursOut: number): TripLike {
  const kmOut = Math.max(0.6, Math.min(11, 0.6 + hoursOut * 2.4));
  const n = 10, lats: number[] = [], lngs: number[] = [];
  for (let i = 0; i <= n; i++) {
    // the drift grows with the distance out, so a short run near the beach stays nearly straight
    const t = i / n, wob = Math.sin(i * 1.7) * 0.35 * t * Math.min(1, kmOut / 6);
    lats.push(+(base.lat0 + (t * kmOut * 0.32 + wob) / 111).toFixed(5));
    lngs.push(+(base.lng0 + (t * kmOut) / 108).toFixed(5));
  }
  return { kuppam: base.kuppam, lat0: base.lat0, lng0: base.lng0, lats, lngs, km: Math.round(kmOut * 10) / 10, ok: true };
}

/** hh:mm:ss */
export function clock(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, "0")).join(":");
}

/** Photos the fisherman picked this session, keyed by catch id (object URLs live only in this tab). */
export const uploaded = new Map<string, string>();

export type Fisher = { id: string; name: string; phone: string; boat: string; boatName: string; kuppam: string };
