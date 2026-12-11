"use client";
// Modal sheet: slides up from the bottom on phones, scales in on desktop.
// Esc or the backdrop closes it; page scrolling pauses while it is open.

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { gsap, reduced } from "@/lib/gsap";
import { getLenis } from "@/components/system/SmoothScroll";
import s from "./sheet.module.css";

export function Sheet({ open, onClose, title, eyebrow, children, width = 560, dark = false }: {
  open: boolean; onClose: () => void; title?: React.ReactNode; eyebrow?: string; children: React.ReactNode; width?: number; dark?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const el = root.current!;
    const panel = el.querySelector<HTMLElement>("[data-panel]")!;
    getLenis()?.stop();
    const mobile = window.matchMedia("(max-width: 640px)").matches;
    if (!reduced()) {
      gsap.fromTo(el.querySelector("[data-back]"), { opacity: 0 }, { opacity: 1, duration: 0.4 });
      gsap.fromTo(panel, mobile ? { yPercent: 100 } : { y: 40, scale: 0.96, opacity: 0 }, mobile ? { yPercent: 0, duration: 0.7, ease: "expo.out" } : { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "expo.out" });
    }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    panel.focus();
    return () => { window.removeEventListener("keydown", key); getLenis()?.start(); };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={root} className={s.root} role="dialog" aria-modal="true">
      <div className={s.back} data-back onClick={onClose} />
      <div className={`${s.panel} ${dark ? s.dark : ""}`} data-panel tabIndex={-1} style={{ maxWidth: width }} data-lenis-prevent>
        <div className={s.head}>
          <div>
            {eyebrow && <p className="eyebrow plain" style={dark ? { color: "var(--on-blue-muted)" } : undefined}>{eyebrow}</p>}
            {title && <h2 className="h2" style={{ marginTop: 8 }}>{title}</h2>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" style={dark ? { color: "var(--bone)", borderColor: "rgba(242,239,230,.3)" } : undefined}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
