"use client";
// The hero voice shared by every full-bleed hero: a title in three voices whose
// letters flip up out of the water and lift toward the pointer, and the rolling,
// magnetic call-to-action buttons.

import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Fragment, useRef } from "react";
import { TLink } from "@/components/system/Transition";
import { cx } from "@/lib/format";
import { gsap, reduced, SplitText, useGSAP } from "@/lib/gsap";
import { Magnetic } from "./motion";
import h from "./hero.module.css";

/** solid Anton, a sunset serif italic, or an outline that fills with a rising and falling tide */
export type Voice = "solid" | "serif" | "outline";
const VOICE: Record<Voice, string> = { solid: h.wSolid, serif: h.wSerif, outline: h.wOutline };

const REACH = 240; // px around the pointer that letters react to

/**
 * One line, three voices. `words` pairs each word with its voice; the page's
 * `className` sets the size. Pointer reactions are scoped to the nearest
 * `<section>` or `[data-hero]` box around the title.
 */
export function HeroTitle({ words, className, label, delay = 0.2, as: Tag = "h1" }: {
  words: [string, Voice][]; className?: string; label?: string; delay?: number; as?: React.ElementType;
}) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    const t = ref.current!;
    const calm = reduced();
    const fine = window.matchMedia("(hover: hover)").matches;
    let played = false, ready = false, fs = 100;
    // each letter's resting centre, relative to the title box: measured once per split, before any transform
    let movers: { cx: number; cy: number; y: (v: number) => void; sc: (v: number) => void; r: (v: number) => void }[] = [];
    let box: DOMRect | null = null; // the title box on screen; dropped on scroll and resize
    const split = SplitText.create([...t.querySelectorAll<HTMLElement>("[data-w]")], {
      type: "chars", autoSplit: true,
      onSplit(self) {
        fs = parseFloat(getComputedStyle(t).fontSize) || 100;
        for (const c of self.chars as HTMLElement[]) {
          if (c.closest("[data-w='outline']")) { c.dataset.c = c.textContent ?? ""; c.style.setProperty("--ox", `${c.offsetLeft}px`); }
        }
        if (calm) return;
        const tb = t.getBoundingClientRect();
        movers = (self.chars as HTMLElement[]).map((el) => {
          const b = el.getBoundingClientRect();
          return {
            cx: b.left - tb.left + b.width / 2, cy: b.top - tb.top + b.height / 2,
            y: gsap.quickTo(el, "y", { duration: 0.7, ease: "power3" }),
            sc: gsap.quickTo(el, "scale", { duration: 0.7, ease: "power3" }),
            r: gsap.quickTo(el, "rotation", { duration: 0.9, ease: "power3" }),
          };
        });
        box = null;
        if (played) { ready = true; return; }
        played = true;
        return gsap.from(self.chars, {
          yPercent: 115, rotationX: -100, opacity: 0, filter: "blur(14px)", transformPerspective: 700, transformOrigin: "50% 100%",
          duration: 1.3, stagger: 0.05, delay, ease: "expo.out", clearProps: "filter",
          onComplete: () => { ready = true; },
        });
      },
    });
    const zone = t.closest("section, [data-hero]") ?? t;
    const drop = () => { box = null; };
    const move = (e: PointerEvent) => {
      if (!ready) return;
      box ??= t.getBoundingClientRect();
      const px = e.clientX - box.left, py = e.clientY - box.top;
      for (const m of movers) {
        const dx = px - m.cx, dy = py - m.cy;
        const f = Math.max(0, 1 - Math.hypot(dx, dy) / REACH), k = f * f * (3 - 2 * f);
        m.y(-k * fs * 0.16); m.sc(1 + k * 0.12); m.r((-dx / REACH) * k * 9);
      }
    };
    const leave = () => movers.forEach((m) => { m.y(0); m.sc(1); m.r(0); });
    if (!calm && fine) {
      zone.addEventListener("pointermove", move as EventListener); zone.addEventListener("pointerleave", leave);
      window.addEventListener("scroll", drop, { passive: true }); window.addEventListener("resize", drop);
    }
    return () => {
      zone.removeEventListener("pointermove", move as EventListener); zone.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", drop); window.removeEventListener("resize", drop);
      split.revert();
    };
  }, { scope: ref, dependencies: [words.map((w) => w.join(":")).join(" ")], revertOnUpdate: true });
  return (
    <Tag ref={ref} className={cx(h.title, className)} aria-label={label ?? words.map((w) => w[0]).join(" ")}>
      {words.map(([w, v], i) => (
        <Fragment key={i}>{i > 0 && " "}<span data-w={v === "outline" ? "outline" : ""} className={VOICE[v]}>{w}</span></Fragment>
      ))}
    </Tag>
  );
}

/** Button label whose letters roll up one after another on hover. */
export function Roll({ text }: { text: string }) {
  return (
    <>
      <span className={h.sr}>{text}</span>
      <span className={h.roll} aria-hidden>
        {[...text].map((ch, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{ch === " " ? "\u00a0" : ch}</span>)}
      </span>
    </>
  );
}

/** A row of hero buttons. */
export function HeroCtas({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx(h.ctas, className)}>{children}</div>;
}

/**
 * A magnetic hero button with a rolling label and a flying arrow. `main` is the
 * light one with the sonar ping and sheen; otherwise a glass outline. A plain
 * `href` becomes a page transition link; `#id` hrefs should pass `onClick`.
 */
export function HeroCta({ label, main = false, icon = main ? "up" : "down", onClick, href, cursor, className }: {
  label: string; main?: boolean; icon?: "up" | "down"; onClick?: () => void; href?: string; cursor?: string; className?: string;
}) {
  const cls = cx("btn lg", main ? "light" : "on-blue", h.cta, main ? h.ctaMain : h.ctaGhost, className);
  const inner = (
    <>
      <Roll text={label} />
      {icon === "up"
        ? <span className={cx(h.ico, h.icoUp)} aria-hidden><ArrowUpRight size={18} /><ArrowUpRight size={18} /></span>
        : <span className={cx(h.ico, h.icoDown)} aria-hidden><ArrowDown size={17} /><ArrowDown size={17} /></span>}
    </>
  );
  return (
    <Magnetic strength={0.3}>
      {href && !onClick
        ? <TLink href={href} className={cls} data-cursor={cursor}>{inner}</TLink>
        : <button type="button" onClick={onClick} className={cls} data-cursor={cursor}>{inner}</button>}
    </Magnetic>
  );
}
