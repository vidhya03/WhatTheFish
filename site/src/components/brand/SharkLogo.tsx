"use client";
// The WhatTheFish shark: the wordmark *is* the fish. Drawn from the traced logo,
// one piece per letter, fin and tail, so it can be animated piece by piece:
//  - every piece sits in a <g data-swim> that the swim loop owns (body wave, tail wag);
//  - the <path data-part> inside it stays free for one-off tweens (draw, ink, flips).
// The head group also carries the jaw (it can snap) and an eyelid (it can blink).

import { useEffect, useRef } from "react";
import { gsap, reduced } from "@/lib/gsap";
import { BOX, ORDER, PATH, VB_H, VB_W, type PartId } from "./shark-paths";
import s from "./shark.module.css";

/** Hinges, in viewBox units. */
export const PIVOT = {
  tail: [1492, 312], // middle of the seam the tail shares with the H
  dorsal: [895, 196],
  pelvic: [690, 420],
  jaw: [234, 348],
} as const satisfies Partial<Record<PartId, readonly [number, number]>>;
export const at = (p: readonly [number, number]) => `${p[0]} ${p[1]}`;

/** The eye hole in the head; the lid is an ink disc that scales down over it. */
export const EYE = { cx: 163.8, cy: 235.6, r: 23 };

/** The body, nose to tail. The jaw rides with the head. */
export const BODY: PartId[] = ["head", "w", "h1", "a", "t1", "t2", "h2", "e", "f", "i", "s", "h3"];

// pieces that were cut apart from one shape get a hairline stroke so no seam shows
const SEAM = new Set<PartId>(["head", "jaw", "w", "h3", "tail"]);
const GROUPS = ORDER.filter((p) => p !== "jaw");

// pieces cut from one shape travel as one, so their seams never open
const SHARE: Partial<Record<PartId, PartId>> = { w: "head", jaw: "head", tail: "h3" };
/** Where a piece sits along the body: 0 at the nose, 1 at the tail. Shared pieces report the same value. */
export const segmentU = (id: string) => {
  const b = BOX[SHARE[id as PartId] ?? (id as PartId)];
  return (b[0] + b[2]) / 2 / VB_W;
};

function Piece({ id }: { id: PartId }) {
  return <path data-part={id} data-seam={SEAM.has(id) || undefined} d={PATH[id]} />;
}

/** A swim loop for one rendered shark. Raise `st.amp` (0–1) to swim, `st.speed` to beat faster. */
export function createSwim(svg: SVGSVGElement) {
  const st = { amp: 0, speed: 1 };
  const bob = svg.querySelector<SVGGElement>("[data-bob]")!;
  const parts = [...svg.querySelectorAll<SVGGElement>("[data-swim]")].map((g) => {
    const id = g.dataset.swim as PartId;
    return { g, id, u: segmentU(id) };
  });
  const [tx, ty] = PIVOT.tail;
  let t = Math.random();
  let on = false;

  const draw = () => {
    const a = st.amp;
    if (a < 0.001) {
      for (const { g } of parts) g.removeAttribute("transform");
      bob.removeAttribute("transform");
      return;
    }
    const w = t * Math.PI * 2;
    for (const { g, id, u } of parts) {
      // a wave that travels nose → tail and grows toward the tail, like a real swimmer
      const ph = w - u * 4.6;
      let tr = `translate(0 ${(a * (3 + 14 * u * u) * Math.sin(ph)).toFixed(2)})`;
      if (id === "tail") {
        // the tail sweeps by shearing about the edge it shares with the H, so that edge stays put
        const f = ph - 0.9;
        tr += ` translate(${tx} ${ty}) skewY(${(a * 9 * Math.sin(f)).toFixed(2)}) scale(${(1 - a * 0.05 * (1 - Math.cos(f))).toFixed(3)} 1) translate(${-tx} ${-ty})`;
      } else if (id === "dorsal" || id === "pelvic") {
        const rot = id === "dorsal" ? -3 * Math.sin(ph - 0.5) : 6 * Math.sin(ph - 1);
        tr += ` rotate(${(a * rot).toFixed(2)} ${at(PIVOT[id])})`;
      }
      g.setAttribute("transform", tr);
    }
    bob.setAttribute("transform", `translate(0 ${(a * 5 * Math.sin(w * 0.37)).toFixed(2)})`);
  };
  const tick = (_time: number, dt: number) => {
    t += (Math.min(dt, 50) / 1000) * 0.95 * st.speed;
    draw();
  };

  return {
    st,
    start() { if (!on) { on = true; gsap.ticker.add(tick); } },
    stop() { if (on) { on = false; gsap.ticker.remove(tick); } draw(); },
  };
}

/** One blink: the lid drops over the eye and lifts again. */
export function blink(svg: SVGSVGElement) {
  const lid = svg.querySelector("[data-lid]");
  if (!lid) return;
  gsap.timeline()
    .set(lid, { opacity: 1, scaleY: 0, svgOrigin: `${EYE.cx} ${EYE.cy - EYE.r}` })
    .to(lid, { scaleY: 1, duration: 0.07, ease: "power2.in" })
    .to(lid, { scaleY: 0, duration: 0.14, ease: "power2.out" }, "+=0.04")
    .set(lid, { opacity: 0 });
}

export function SharkLogo({ className = "", swim = "off", label = "WhatTheFish" }: {
  className?: string;
  /** "hover": swims and blinks while the pointer is over it. */
  swim?: "off" | "hover";
  /** Accessible name; pass null when the logo is decorative. */
  label?: string | null;
}) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (swim !== "hover" || reduced()) return;
    const svg = ref.current!;
    const sw = createSwim(svg);
    let tw: gsap.core.Tween | null = null;
    const enter = () => {
      tw?.kill();
      sw.start();
      tw = gsap.to(sw.st, { amp: 1, speed: 1.5, duration: 0.45, ease: "power2.out" });
      blink(svg);
    };
    const leave = () => {
      tw?.kill();
      tw = gsap.to(sw.st, { amp: 0, speed: 1, duration: 0.9, ease: "power2.inOut", onComplete: sw.stop });
    };
    svg.addEventListener("pointerenter", enter);
    svg.addEventListener("pointerleave", leave);
    return () => {
      svg.removeEventListener("pointerenter", enter);
      svg.removeEventListener("pointerleave", leave);
      tw?.kill();
      sw.st.amp = 0;
      sw.stop();
    };
  }, [swim]);

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className={`${s.shark} ${className}`}
      style={{ aspectRatio: `${VB_W} / ${VB_H}` }}
      fillRule="evenodd"
      role={label ? "img" : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
    >
      <g data-bob>
        {GROUPS.map((id) => (
          <g key={id} data-swim={id}>
            {id === "head" && <Piece id="jaw" />}
            <Piece id={id} />
            {id === "head" && <ellipse data-lid cx={EYE.cx} cy={EYE.cy} rx={EYE.r} ry={EYE.r} />}
          </g>
        ))}
      </g>
    </svg>
  );
}
