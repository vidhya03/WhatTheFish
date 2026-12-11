"use client";
// Thermal printer: the paper feeds out of the slot line by line, a rubber stamp
// slams down when it has printed (the paper jolts), then it can be re-printed,
// torn off or its reference copied. Used for the customer's payment receipt, the
// fisherman's payout slip and the operator's pack labels.

import { Copy, Printer as PrinterIcon, RotateCw, Scissors } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { gsap, reduced } from "@/lib/gsap";
import { toast } from "@/lib/store";
import s from "./printer.module.css";

/** ease-in-out with a faint stutter, like a thermal printer advancing line by line */
const feed = (t: number) => {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return Math.min(1, e + Math.sin(t * Math.PI * 22) * 0.004 * (1 - t));
};

export type Stamp = { text: string; sub?: string; tone?: "blue" | "fresh" | "bad" | "ink" };
type Phase = "print" | "done" | "torn";

export function Printer({
  children, stamp, brand = "WTF·PRINT", copyText, copyLabel = "Copy ID", status, width = 360, delay = 0.35, duration = 2.6, onPrinted, actions = true, compact = false,
}: {
  children: React.ReactNode;
  stamp: Stamp;
  brand?: string;
  copyText?: string;
  copyLabel?: string;
  status?: Partial<Record<Phase, { t: string; s?: string }>>;
  width?: number;
  delay?: number;
  duration?: number;
  onPrinted?: () => void;
  actions?: boolean;
  compact?: boolean;
}) {
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>("print");
  const paper = useRef<HTMLDivElement>(null);
  const path = useRef<HTMLDivElement>(null);
  const stampEl = useRef<HTMLDivElement>(null);
  const led = useRef<HTMLSpanElement>(null);

  // feed the paper out, then stamp it
  useEffect(() => {
    const p = paper.current, st = stampEl.current;
    if (!p || !st) return;
    setPhase("print");
    if (reduced()) { gsap.set(p, { yPercent: 0 }); gsap.set(st, { opacity: 0.92, scale: 1, rotation: -12 }); setPhase("done"); onPrinted?.(); return; }
    const blink = led.current ? gsap.to(led.current, { opacity: 0.2, repeat: -1, yoyo: true, duration: 0.3 }) : null;
    const tl = gsap.timeline();
    tl.set(st, { opacity: 0 })
      .fromTo(p, { yPercent: -102, x: 0, rotation: 0, opacity: 1 }, { yPercent: 0, duration, ease: feed, delay })
      .add(() => { blink?.kill(); if (led.current) gsap.set(led.current, { opacity: 1 }); setPhase("done"); onPrinted?.(); })
      .fromTo(st, { scale: 2.8, opacity: 0, rotation: -28 }, { scale: 1, opacity: 0.92, rotation: -12, duration: 0.42, ease: "back.out(2.6)" })
      .fromTo(st.querySelector("[data-burst]"), { scale: 0.6, opacity: 0.7 }, { scale: 1.9, opacity: 0, duration: 0.6, ease: "power2.out" }, "<0.1")
      .to(path.current, { keyframes: { x: [0, -4, 4, -2, 1, 0] }, duration: 0.35, ease: "none" }, "<");
    return () => { tl.kill(); blink?.kill(); };
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  const tear = () => {
    const p = paper.current;
    if (!p) return;
    gsap.to(p, { yPercent: 18, x: 40, rotation: 7, opacity: 0, duration: 0.75, ease: "power3.in", onComplete: () => setPhase("torn") });
    toast("Saved. Print it again any time.");
  };
  const copy = () => { if (!copyText) return; navigator.clipboard?.writeText(copyText).catch(() => {}); toast(`${copyText} copied`); };

  const st = { print: { t: "Printing…", s: "" }, done: { t: "Done", s: "" }, torn: { t: "Torn off and saved", s: "" }, ...status }[phase];
  const tone = stamp.tone ?? "blue";

  return (
    <div className={s.wrap} style={{ maxWidth: width }}>
      <div className={s.printer}>
        <span className={s.gloss} aria-hidden />
        <span className={s.brand}>{brand}</span>
        <span className={s.ledWrap}><span ref={led} className={`${s.led} ${phase === "print" ? s.ledOn : ""}`} /></span>
        <span className={s.slot} aria-hidden />
        <span className={s.slotGlow} aria-hidden />
      </div>
      <div ref={path} className={`${s.path} ${phase === "torn" ? s.open : ""}`}>
        <span className={s.shade} aria-hidden />
        {phase !== "torn" ? (
          <div key={run} ref={paper} className={s.paperMove}>
            <div className={`${s.paper} ${compact ? s.compact : ""}`}>
              <span className={s.grain} aria-hidden />
              <div className={s.content}>{children}</div>
              <div ref={stampEl} className={`${s.stamp} ${s[tone]}`} style={{ opacity: 0 }} aria-hidden={phase === "print"}>
                <span className={s.stampOuter}>
                  <span className={s.stampInner}>
                    <span className={s.stampText}>{stamp.text}</span>
                    {stamp.sub && <span className={s.stampSub}>{stamp.sub}</span>}
                  </span>
                </span>
                <span className={s.burst} data-burst />
              </div>
            </div>
          </div>
        ) : (
          <div className={s.torn}><Scissors size={22} /><span>Torn off and saved</span></div>
        )}
      </div>
      {actions && (
        <div className={s.foot}>
          <p className={s.status}>{st.t}</p>
          {st.s && <p className="small muted center">{st.s}</p>}
          <div className={s.actions}>
            <button className="btn sm dark" onClick={() => { setPhase("print"); setRun((r) => r + 1); }} disabled={phase === "print"}>
              {phase === "print" ? <RotateCw size={14} className={s.spin} /> : <PrinterIcon size={15} />}
              {phase === "print" ? "Printing…" : "Print again"}
            </button>
            <button className="btn sm ghost" onClick={tear} disabled={phase !== "done"}><Scissors size={15} /> Tear off</button>
            {copyText && <button className="btn sm ghost" onClick={copy}><Copy size={15} /> {copyLabel}</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** One receipt line: label left, amount right. */
export function RRow({ l, r, strong, dim, accent }: { l: React.ReactNode; r: React.ReactNode; strong?: boolean; dim?: boolean; accent?: boolean }) {
  return (
    <div className={`${s.rrow} ${strong ? s.strong : ""} ${dim ? s.dim : ""} ${accent ? s.accent : ""}`}>
      <span>{l}</span><span>{r}</span>
    </div>
  );
}
export const RDash = () => <div className={s.rdash} />;
export const RRule = () => <div className={s.rrule} />;

/** Deterministic barcode from any string. */
export function Barcode({ seed }: { seed: string }) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 196) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; const w = 1 + (h % 3); bars.push({ x, w }); x += w + 1 + ((h >>> 4) % 2); }
  return (
    <svg viewBox="0 0 200 36" preserveAspectRatio="none" style={{ width: "100%", height: 36 }} aria-hidden>
      {bars.map((b, i) => <rect key={i} x={b.x} y={0} width={b.w} height={36} fill="#14162a" />)}
    </svg>
  );
}
