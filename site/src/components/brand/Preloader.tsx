"use client";
// Opening motion graphic on a plain page, played while the database engine downloads.
// A single hairline is the sea, and doubles as the progress bar.
//  1. the line draws out; a dorsal fin cuts in along it from the right, the tail tip
//     flicking behind, leaving a trail of ripples;
//  2. the fin slides under. A beat of stillness;
//  3. the whole shark breaches nose-first through the line with an ink splash, hangs,
//     and drops into place; each letter overshoots and settles a beat after the one
//     in front of it, and the dorsal fin, pressed flat by the water, springs back up;
//  4. it blinks, snaps its jaw, and swims on the spot until the engine is ready;
//  5. then it winds back and darts into the navbar logo's exact spot as the page wipes in.
// Every load plays the full intro; reduced motion just fades.

import { useEffect, useRef } from "react";
import { gsap, reduced, useGSAP } from "@/lib/gsap";
import { PIVOT, SharkLogo, at, blink, createSwim, segmentU } from "./SharkLogo";
import { VB_H, VB_W } from "./shark-paths";
import s from "./preloader.module.css";

const FIN_LINE = 128; // logo units: with the sea here only the dorsal fin (and a flicked tail tip) clears the surface
const FIN_WAKE = 965; // logo units: the fin's trailing edge, where its wake starts

export function Preloader({ progress, ready, error, onDone }: { progress: number; ready: boolean; error?: string | null; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const shown = useRef({ v: 0 });
  const introOver = useRef(false);
  const readyRef = useRef(ready);
  const leaving = useRef(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const exitRef = useRef<() => void>(() => {});

  // the counter and the sea line fill toward the real download progress
  useEffect(() => {
    const t = gsap.to(shown.current, {
      v: progress * 100, duration: 0.7, ease: "power2.out",
      onUpdate: () => {
        const v = shown.current.v;
        if (counter.current) counter.current.textContent = String(Math.round(v)).padStart(3, "0");
        if (bar.current) bar.current.style.transform = `scaleX(${v / 100})`;
      },
    });
    return () => { t.kill(); };
  }, [progress]);

  const tryExit = () => { if (introOver.current && readyRef.current && !leaving.current) { leaving.current = true; exitRef.current(); } };
  useEffect(() => { readyRef.current = ready; tryExit(); }); // eslint-disable-line react-hooks/exhaustive-deps

  const { contextSafe } = useGSAP((_ctx, safe) => {
    const el = root.current!;
    const q = <T extends Element = HTMLElement>(sel: string) => el.querySelector<T>(sel)!;
    const scene = q("[data-scene]"), sky = q("[data-sky]"), wrap = q("[data-logo]"), jump = q("[data-jump]");
    const drops = q("[data-drops]"), rings = q("[data-rings]"), water = q("[data-water]"), panel = q("[data-panel]");
    const meta = el.querySelectorAll<HTMLElement>("[data-meta]");
    const svg = jump.querySelector("svg")!;
    const parts = [...svg.querySelectorAll<SVGPathElement>("[data-part]")];
    const part = (id: string) => svg.querySelector<SVGPathElement>(`[data-part="${id}"]`)!;
    const jaw = part("jaw"), dorsal = part("dorsal");
    const swim = createSwim(svg);
    let blinker: gsap.core.Tween | null = null;

    // ---------------------------------------------------------------- exit
    exitRef.current = safe!(() => {
      const finish = () => onDone();
      blinker?.kill();
      if (reduced()) { gsap.to(el, { opacity: 0, duration: 0.4, onComplete: finish }); return; }
      const nav = document.querySelector<SVGSVGElement>("[data-nav-logo] svg");
      gsap.set(sky, { clipPath: "none" });
      gsap.set(wrap, { transformOrigin: "0 0" });
      const tl = gsap.timeline({ onComplete: finish });
      tl.to([...meta, water], { opacity: 0, duration: 0.3, ease: "power2.in" }, 0)
        .to(swim.st, { amp: 1, speed: 2.4, duration: 0.35, ease: "power2.out" }, 0)
        // a small wind-up backwards before the dart
        .to(wrap, { x: "+=" + wrap.offsetWidth * 0.03, duration: 0.35, ease: "power2.out" }, 0)
        .add(() => {
          if (!nav) return;
          const a = wrap.getBoundingClientRect(), b = nav.getBoundingClientRect();
          const x = gsap.getProperty(wrap, "x") as number, y = gsap.getProperty(wrap, "y") as number;
          tl.to(wrap, { x: x + b.left - a.left, scale: b.width / a.width, duration: 1.05, ease: "power3.inOut" }, 0.35)
            .to(wrap, { y: y + b.top - a.top, duration: 1.05, ease: "power2.inOut" }, 0.35)
            .to(svg, { keyframes: { rotation: [0, 9, 0] }, duration: 1.05, ease: "sine.inOut" }, 0.35); // nose up as it climbs
        }, 0.35)
        .to(swim.st, { amp: 0, duration: 0.85, ease: "power2.inOut" }, 0.55) // lands perfectly still
        .to(panel, { clipPath: "inset(0% 0% 100% 0%)", duration: 1.05, ease: "expo.inOut" }, 0.5)
        .to({}, { duration: 0.05 }, 1.45);
    });

    const settle = () => {
      introOver.current = true;
      // the odd blink while it waits for the engine
      const loop = () => { blink(svg); blinker = gsap.delayedCall(gsap.utils.random(2.2, 4.2), loop); };
      if (!reduced()) blinker = gsap.delayedCall(1.4, loop);
      tryExit();
    };

    if (reduced()) { settle(); return () => { blinker?.kill(); }; }

    // ---------------------------------------------------------------- set the scene (px, relative to the logo's resting box)
    const W = scene.offsetWidth, H = scene.offsetHeight, k = W / VB_W;
    const sea = H * parseFloat(getComputedStyle(scene).getPropertyValue("--sea")); // the surface, from the top of the logo box

    const ring = (x: number, size = 1, tall = 1) => {
      const r = document.createElement("span");
      r.className = s.ring;
      rings.appendChild(r);
      gsap.set(r, { left: x, top: sea });
      gsap.fromTo(r, { scaleX: 0.15, scaleY: 0.15, opacity: 0.75 }, { scaleX: 2.2 * size, scaleY: 1.1 * size * tall, opacity: 0, duration: 0.95, ease: "power2.out", onComplete: () => r.remove() });
    };
    // ink droplets thrown up off the surface; they vanish again where they fall back through it
    const splash = (x: number, n = 9, lift = 90, spread = 55) => {
      ring(x, 1.3);
      for (let i = 0; i < n; i++) {
        const d = document.createElement("span");
        d.className = s.drop;
        drops.appendChild(d);
        const size = gsap.utils.random(2.5, 6.5);
        gsap.set(d, { left: x + gsap.utils.random(-18, 18), top: sea, width: size, height: size });
        gsap.timeline({ onComplete: () => d.remove() })
          .to(d, { x: gsap.utils.random(-spread, spread), y: -gsap.utils.random(lift * 0.35, lift), duration: gsap.utils.random(0.3, 0.46), ease: "power2.out" })
          .to(d, { y: "+=" + lift * 1.4, duration: 0.5, ease: "power2.in" });
      }
    };

    gsap.set(dorsal, { svgOrigin: at(PIVOT.dorsal) });
    gsap.set(jaw, { svgOrigin: at(PIVOT.jaw) });
    const lag = (_i: number, t: Element) => segmentU((t as SVGElement).dataset.part!) * 0.34; // nose first, tail last

    // the breach: up through the surface nose-first, hang, drop into place with follow-through
    const breach = (tl: gsap.core.Timeline, t0: number) => tl
      .set(jump, { x: W * 0.08, y: H * 1.4, rotation: 24 }, t0)
      .set(swim.st, { amp: 1, speed: 3 }, t0)
      .to(jump, { x: -W * 0.015, y: -H * 0.26, duration: 0.6, ease: "power3.out" }, t0 + 0.05)
      // it leaves the water nose-up and only levels out at the top of the arc
      .to(jump, { rotation: -6, duration: 0.8, ease: "power1.inOut" }, t0 + 0.05)
      .to(dorsal, { rotation: 34, duration: 0.22, ease: "power2.out" }, t0 + 0.05) // pressed flat by the water
      .add(() => splash(W * 0.2, 8, 80), t0 + 0.09)
      .add(() => splash(W * 0.5, 12, 120, 70), t0 + 0.16)
      .add(() => splash(W * 0.8, 8, 85), t0 + 0.24)
      .to(dorsal, { rotation: 0, duration: 1, ease: "elastic.out(1.1, 0.35)" }, t0 + 0.42)
      .to(swim.st, { speed: 1, duration: 0.8 }, t0 + 0.45)
      .to(jump, { x: 0, y: 0, rotation: 0, duration: 1.15, ease: "elastic.out(1, 0.6)" }, t0 + 0.65)
      .add(() => ring(W * 0.45, 0.8), t0 + 0.8)
      .to(parts, { keyframes: { y: [0, 20, -8, 0], easeEach: "sine.inOut" }, duration: 0.75, stagger: lag }, t0 + 0.72);

    const tl = gsap.timeline({ onComplete: settle });
    tlRef.current = tl;
    swim.start();

    // ---------------------------------------------------------------- the full intro (every load)
    let last = 0;
    const wake = () => {
      const now = performance.now();
      if (now - last < 110) return;
      last = now;
      ring((gsap.getProperty(jump, "x") as number) + FIN_WAKE * k, 0.42, 2.2);
    };
    gsap.set(water, { scaleX: 0 });
    gsap.set(jump, { x: window.innerWidth - scene.getBoundingClientRect().left + 40, y: sea - FIN_LINE * k });
    gsap.set(swim.st, { amp: 1, speed: 1.3 });

    // 1. the sea, then a fin cuts in along it
    tl.to(water, { scaleX: 1, duration: 1, ease: "expo.inOut" }, 0)
      .from(meta, { opacity: 0, duration: 0.6 }, 0.4)
      .to(jump, { x: 0, duration: 1.6, ease: "power2.out", onUpdate: wake }, 0.15)
      // 2. it slides under; a beat of stillness
      .to(jump, { y: sea + 10, duration: 0.42, ease: "power2.in" }, 1.85)
      .add(() => ring(900 * k, 1.1), 2.12);
    // 3. the breach
    breach(tl, 2.55);
    // 4. a little character: blink, blink, snap
    tl.add(() => blink(svg), 4.05)
      .add(() => blink(svg), 4.3)
      .to(jaw, { rotation: -11, duration: 0.2, ease: "power2.out" }, 4.5)
      .to(jaw, { rotation: 0, duration: 0.13, ease: "power4.in" }, 4.78)
      .to(jump, { keyframes: { x: [-5, 4, -2, 0] }, duration: 0.28, ease: "none" }, 4.91)
      .to(swim.st, { amp: 0.75, duration: 0.6 }, 4.5)
      .to({}, { duration: 0.15 }, 5.1);

    return () => { swim.stop(); blinker?.kill(); };
  }, { scope: root });

  const skip = contextSafe(() => { tlRef.current?.progress(1); });

  return (
    <div ref={root} className={s.root} aria-live="polite" aria-label="Loading WhatTheFish">
      <div className={s.panel} data-panel />

      <div className={s.stage}>
        <div className={s.scene} data-scene style={{ aspectRatio: `${VB_W} / ${VB_H}` }}>
          <span className={s.rings} data-rings />
          {/* everything in the sky is cut off at the surface */}
          <div className={s.sky} data-sky>
            <div className={s.logo} data-logo>
              <div className={s.jump} data-jump><SharkLogo className={s.shark} label={null} /></div>
            </div>
            <span className={s.drops} data-drops />
          </div>
          <span className={s.water} data-water><span ref={bar} className={s.fill} /></span>
          <span className={s.count} data-meta><span ref={counter}>000</span>%</span>
          {error && <span className={s.error} data-meta>{error}</span>}
        </div>
      </div>

      {error
        ? <button className={s.skip} onClick={() => location.reload()} data-meta>Try again</button>
        : <button className={s.skip} onClick={skip} data-meta>Skip intro</button>}
    </div>
  );
}
