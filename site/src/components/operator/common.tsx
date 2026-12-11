"use client";
// Small pieces shared by the operator console: the catch selected across tabs,
// the section heading, the catch picker and status labels.

import { useSyncExternalStore } from "react";
import { setTab } from "@/components/system/apps";
import { routeHref } from "@/components/system/route";
import { FishPhoto } from "@/components/ui/FishArt";
import { SplitTitle } from "@/components/ui/motion";
import type { Row } from "@/lib/db";
import { asset } from "@/lib/db";
import { kg } from "@/lib/format";
import s from "./op.module.css";

// ------------------------------------------------------------ the catch in focus, shared by every tab
let sel: string | null = null;
const ls = new Set<() => void>();
export function setSel(id: string | null) { sel = id; ls.forEach((l) => l()); }
export function useSel(): [string | null, (id: string | null) => void] {
  const v = useSyncExternalStore((l) => { ls.add(l); return () => { ls.delete(l); }; }, () => sel, () => null);
  return [v, setSel];
}
/** Jump to another tab with a catch in focus. */
export function goTo(tab: string, id?: string) { if (id) setSel(id); setTab("operator", tab); }

export const STATUS: Record<string, string> = {
  landed: "Landed", scanned: "Scanned", rejected: "Rejected", offered: "Open for orders", allocated: "Allocated",
  packed: "Packed", unsold: "Unsold", recalled: "Recalled",
};
export const statusBadge = (st: string) =>
  st === "offered" ? "badge blue dot pulse" : st === "rejected" || st === "recalled" ? "badge bad" : st === "allocated" ? "badge ink" : st === "packed" ? "badge fresh" : "badge outline";

/** Link to a pack's journey that works with path or hash routing; traceUrl is the absolute form for QR codes. */
export const traceHref = (pack: string) => routeHref("/trace?id=" + pack);
export const traceUrl = (pack: string) => {
  const h = traceHref(pack);
  if (typeof window === "undefined") return h;
  return h.startsWith("#") ? location.origin + location.pathname + h : location.origin + h;
};

/** Section heading for a tab: index, eyebrow, big title, a line of context, actions on the right. */
export function Head({ n, eyebrow, title, sub, right }: { n: string; eyebrow: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className={s.head}>
      <p className="eyebrow">{n} · {eyebrow}</p>
      <div className={s.headRow}>
        <SplitTitle className="h1" as="h1">{title}</SplitTitle>
        {right && <div className="row">{right}</div>}
      </div>
      {sub && <p className="lead">{sub}</p>}
    </header>
  );
}

/** Horizontal strip of catches to choose from. */
export function CatchPicker({ items, value, onChange, dark = false }: { items: Row[]; value?: string; onChange: (id: string) => void; dark?: boolean }) {
  if (items.length < 2) return null;
  return (
    <div className={`${s.picker} ${dark ? s.pickerDark : ""}`} role="listbox" aria-label="Choose a catch" data-lenis-prevent>
      {items.map((c) => (
        <button key={c.id} type="button" role="option" aria-selected={c.id === value} className={`${s.pick} ${c.id === value ? s.pickOn : ""}`} onClick={() => onChange(c.id)}>
          <FishPhoto skey={c.skey} alt="" className={s.pickImg} />
          <span className={s.pickText}>
            <b>{c.species}</b>
            <span>{kg(c.raw)} · {c.boat}</span>
            <span className={s.pickSt}>{STATUS[c.status] ?? c.status}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Empty state with a real photo behind it. */
export function Empty({ title, children, photo }: { title: string; children?: React.ReactNode; photo: string }) {
  return (
    <div className={s.empty}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset(photo)} alt="" className={s.emptyImg} loading="lazy" />
      <div className={s.emptyBody}>
        <p className="h2">{title}</p>
        {children && <div className="small" style={{ opacity: 0.85, maxWidth: 520 }}>{children}</div>}
      </div>
    </div>
  );
}
