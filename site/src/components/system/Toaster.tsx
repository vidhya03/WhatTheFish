"use client";
import { Check, Info, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { dismissToast, useToasts } from "@/lib/store";
import s from "./toaster.module.css";

export function Toaster() {
  const list = useToasts();
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<number>());
  useEffect(() => {
    root.current?.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => {
      const id = Number(el.dataset.t);
      if (seen.current.has(id)) return;
      seen.current.add(id);
      gsap.fromTo(el, { y: 40, opacity: 0, scale: 0.92, filter: "blur(6px)" }, { y: 0, opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.7, ease: "back.out(1.6)" });
    });
  }, [list]);
  return (
    <div ref={root} className={s.root} role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} data-t={t.id} className={`${s.toast} ${s[t.kind]}`}>
          <span className={s.icon}>{t.kind === "error" ? <TriangleAlert size={16} /> : t.kind === "info" ? <Info size={16} /> : <Check size={16} strokeWidth={3} />}</span>
          <span className={s.msg}>{t.msg}</span>
          <button className={s.x} onClick={() => dismissToast(t.id)} aria-label="Dismiss"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}
