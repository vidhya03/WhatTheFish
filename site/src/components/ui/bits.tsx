"use client";
// Shared pieces: freshness ring, QR code, segmented control, switch, Cypher
// reveal, notification trail, page heading.

import qrcode from "qrcode-generator";
import { Check, ChevronDown, Copy } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { time } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import { toast } from "@/lib/store";
import { SplitTitle } from "./motion";

const useIso = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export const bandOf = (n: number) => (n >= 95 ? "fresh" : n >= 90 ? "good" : "not fresh");
export const bandColor = (n: number) => (n >= 95 ? "var(--fresh)" : n >= 90 ? "var(--good)" : "var(--bad)");

/** Circular freshness gauge: the arc and the number count up together. */
export function FreshRing({ score, size = 132, stroke = 9, label = true, light = false }: { score: number; size?: number; stroke?: number; label?: boolean; light?: boolean }) {
  const arc = useRef<SVGCircleElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  useEffect(() => {
    const o = { v: 0 };
    const draw = () => {
      arc.current?.setAttribute("stroke-dashoffset", String(c * (1 - o.v / 100)));
      if (num.current) num.current.textContent = String(Math.round(o.v));
    };
    if (reduced()) { o.v = score; draw(); return; }
    const t = gsap.to(o, { v: score, duration: 1.8, ease: "expo.out", onUpdate: draw });
    return () => { t.kill(); };
  }, [score, c]);
  const col = bandColor(score);
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={light ? "rgba(242,239,230,.18)" : "var(--line)"} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeDasharray="2 5" stroke={light ? "rgba(242,239,230,.25)" : "var(--line-2)"} strokeWidth={stroke * 0.35} />
        <circle ref={arc} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center" }}>
        <span ref={num} style={{ font: `400 ${size * 0.36}px/0.9 var(--display)`, fontVariantNumeric: "tabular-nums" }}>0</span>
        {label && <span style={{ font: "600 9.5px/1 var(--mono)", letterSpacing: ".14em", textTransform: "uppercase", marginTop: 4, color: col }}>{bandOf(score)}</span>}
      </div>
    </div>
  );
}

/** QR code as crisp SVG. */
export function QR({ text, className, fg = "#0a0d26", bg = "#ffffff", quiet = 2, title }: { text: string; className?: string; fg?: string; bg?: string; quiet?: number; title?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    return { d, n };
  }, [text, quiet]);
  return (
    <svg viewBox={`0 0 ${n + quiet * 2} ${n + quiet * 2}`} className={className} role="img" aria-label={title ?? "QR code"} shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill={bg} />
      <path d={d} fill={fg} />
    </svg>
  );
}

/** Pill-style segmented control whose highlight glides between options. */
export function Segmented<T extends string>({ value, options, onChange, className, size }: {
  value: T; options: { value: T; label: React.ReactNode }[]; onChange: (v: T) => void; className?: string; size?: "sm";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useIso(() => {
    const el = ref.current;
    if (!el) return;
    const i = options.findIndex((o) => o.value === value);
    const b = el.querySelectorAll<HTMLButtonElement>("button")[i];
    const pill = el.querySelector<HTMLElement>(".seg-pill");
    if (!b || !pill) return;
    gsap.to(pill, { x: b.offsetLeft - 5, width: b.offsetWidth, duration: first.current ? 0 : 0.6, ease: "expo.out" });
    first.current = false;
  }, [value, options.length]);
  return (
    <div ref={ref} className={`seg ${className ?? ""}`} role="group" style={size === "sm" ? { fontSize: 12 } : undefined}>
      <span className="seg-pill" style={{ left: 5, width: 0 }} />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

/** "Show the Cypher": the graph query behind a step, for the curious (and the judges). */
export function Cypher({ query, label = "Show the Cypher", dark = false }: { query: string; label?: string; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (open) gsap.fromTo(el, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.6, ease: "expo.out" });
  }, [open]);
  return (
    <div style={{ marginTop: 14 }}>
      <button type="button" className="link" onClick={() => setOpen((o) => !o)} aria-expanded={open} style={dark ? { color: "var(--bone)" } : undefined}>
        {label} <ChevronDown size={15} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .4s" }} />
      </button>
      {open && (
        <div ref={box} style={{ overflow: "hidden", position: "relative", marginTop: 10 }}>
          <pre className="cypher">{query.trim()}</pre>
          <button type="button" className="icon-btn" aria-label="Copy query" onClick={() => { navigator.clipboard?.writeText(query.trim()).catch(() => {}); toast("Cypher copied"); }}
            style={{ position: "absolute", top: 8, right: 8, width: 32, height: 32, color: "#c9ccff", borderColor: "rgba(201,204,255,.3)" }}><Copy size={14} /></button>
        </div>
      )}
    </div>
  );
}

/** The order a customer is notified in: chips light up as each channel goes out. */
export function NotifyTrail({ rows, dark = false }: { rows: { ch: string; status: string; due: string }[]; dark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<string>("");
  useEffect(() => {
    const sig = rows.map((r) => r.status).join(",");
    if (prev.current && prev.current !== sig) {
      ref.current?.querySelectorAll("[data-sent]").forEach((el, i) => { if (i === rows.filter((r) => r.status === "sent").length - 1) gsap.fromTo(el, { scale: 0.6 }, { scale: 1, duration: 0.6, ease: "back.out(3)" }); });
    }
    prev.current = sig;
  }, [rows]);
  if (!rows.length) return null;
  return (
    <div ref={ref} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      {rows.map((n, i) => {
        const sent = n.status === "sent", stopped = n.status === "stopped";
        return (
          <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {i > 0 && <span style={{ width: 14, height: 1.5, background: dark ? "rgba(242,239,230,.3)" : "var(--line-2)" }} />}
            <span data-sent={sent ? "" : undefined} title={sent ? `Sent ${time(n.due)}` : stopped ? "Stopped: they opened the app" : `Due ${time(n.due)}`}
              style={{
                display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 999, font: "600 11.5px/1 var(--sans)",
                background: sent ? "var(--blue)" : "transparent", color: sent ? "var(--bone)" : dark ? "rgba(242,239,230,.7)" : "var(--muted)",
                boxShadow: sent ? "none" : `inset 0 0 0 1.2px ${dark ? "rgba(242,239,230,.3)" : "var(--line-2)"}`, opacity: stopped ? 0.45 : 1,
                textDecoration: stopped ? "line-through" : "none",
              }}>
              {sent && <Check size={11} strokeWidth={3.5} />}{n.ch}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Top of every page: index, giant title and a line of context. */
export function PageHead({ index, eyebrow, title, sub, children }: {
  index: string; eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <header style={{ display: "grid", gap: 12, marginBottom: "clamp(14px, 2vw, 28px)" }}>
      <div className="row spread">
        <p className="eyebrow">{index} · {eyebrow}</p>
      </div>
      <div className="row spread" style={{ alignItems: "flex-end", gap: 24 }}>
        <SplitTitle className="display">{title}</SplitTitle>
        {children && <div className="row" style={{ paddingBottom: 8 }}>{children}</div>}
      </div>
      {sub && <p className="lead">{sub}</p>}
    </header>
  );
}
