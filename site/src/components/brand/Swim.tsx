"use client";
// Swimming fish, drawn in code.
//
// Each fish is a top-down koi silhouette. Its spine follows a travelling sine
// wave (the head barely moves, the tail sweeps), the outline is rebuilt from
// that spine every frame, the forked tail lags the body and the fins flap.
// Fish are drawn white inside a layer with `mix-blend-mode: difference`, so
// wherever one crosses a letter the letter flips colour: text and fish blend.
//
//  - <SwimFish>: one fish that swims in place; move it with GSAP (motionPath).
//  - <SwimPond>: a school that steers itself: wanders, keeps apart, follows the
//    pointer, and rushes to food when you click or tap.

import { useEffect, useRef } from "react";
import { gsap, reduced } from "@/lib/gsap";

type P = [number, number];
const N = 16; // spine segments
const LEN = 100; // fish length in local units; the nose is at x = 0 and it faces +x
const W = 14.3; // body half-width scale
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Smooth closed outline through the points; a point given twice becomes a sharp corner. */
function smooth(pts: P[]) {
  const n = pts.length;
  const mid = (i: number): P => { const a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  let m = mid(0);
  let d = `M${r1(m[0])} ${r1(m[1])}`;
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    m = mid(i);
    d += `Q${r1(p[0])} ${r1(p[1])} ${r1(m[0])} ${r1(m[1])}`;
  }
  return d + "Z";
}
const circle = ([x, y]: P, r: number) => `M${r1(x - r)} ${r1(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

export type FishShape = { body: string; fins: string; eyes: string };

/** The fish at one instant. `phase` drives the swim wave, `bend` curves the body into a turn. */
export function fishShape(phase: number, amp = 0.1, bend = 0): FishShape {
  const sp: P[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    sp.push([-t * LEN, LEN * (amp * (0.06 + t * t) * Math.sin(phase - t * 4.4) + bend * t * t)]);
  }
  const L: P[] = [], R: P[] = [], nrm: P[] = [], tan: P[] = [];
  for (let i = 0; i <= N; i++) {
    const a = sp[Math.max(0, i - 1)], b = sp[Math.min(N, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    const nx = -ty, ny = tx;
    const t = i / N;
    const w = W * (2.2 * Math.sqrt(t) * Math.pow(1 - t, 1.2) + 0.12);
    tan.push([tx, ty]);
    nrm.push([nx, ny]);
    L.push([sp[i][0] + nx * w, sp[i][1] + ny * w]);
    R.push([sp[i][0] - nx * w, sp[i][1] - ny * w]);
  }

  // forked tail: follows the end of the spine and lags a little behind the wave
  const T = sp[N];
  const [dx, dy] = tan[N];
  const sw = 0.42 * Math.sin(phase - 5.3);
  const c = Math.cos(sw), s = Math.sin(sw);
  const ux = dx * c - dy * s, uy = dx * s + dy * c, vx = -uy, vy = ux;
  const at = (along: number, side: number): P => [T[0] + ux * along + vx * side, T[1] + uy * along + vy * side];
  const tipA = at(31, 19), tipB = at(31, -19), notch = at(15, 0);
  const tail: P[] = [at(7, 6), at(19, 15), tipA, tipA, at(24, 7), notch, notch, at(24, -7), tipB, tipB, at(19, -15), at(7, -6)];

  const nose: P = [sp[0][0] + 3.5, sp[0][1]];
  const body = smooth([nose, ...L, ...tail, ...[...R].reverse()]);

  // pectoral and pelvic fins, flapping out of step with each other
  const fin = (i: number, side: 1 | -1, size: number, flap: number) => {
    const edge = side > 0 ? L : R;
    const base = edge[i], base2 = edge[i + 2];
    const [nx, ny] = nrm[i], [tx, ty] = tan[i];
    const out = size * (1 + 0.22 * flap);
    const tip: P = [base[0] + nx * side * out + tx * size * 0.95, base[1] + ny * side * out + ty * size * 0.95];
    const ctl: P = [base[0] + nx * side * out * 0.85 - tx * size * 0.15, base[1] + ny * side * out * 0.85 - ty * size * 0.15];
    return smooth([base, ctl, tip, tip, base2]);
  };
  const fl = Math.sin(phase * 0.8), fr = Math.sin(phase * 0.8 + 1.6);
  const fins = fin(3, 1, 13, fl) + fin(3, -1, 13, fr) + fin(8, 1, 7, fr) + fin(8, -1, 7, fl);

  // eyes: black, so under the difference blend they show whatever is behind
  const [enx, eny] = nrm[1];
  const eyes = circle([sp[1][0] + enx * 5.2, sp[1][1] + eny * 5.2], 2.1) + circle([sp[1][0] - enx * 5.2, sp[1][1] - eny * 5.2], 2.1);
  return { body, fins, eyes };
}

/** One fish that swims in place. Position it (and turn it) from outside, e.g. with motionPath + autoRotate. */
export function SwimFish({ className, speed = 1, amp = 0.1, ...rest }: { className?: string; speed?: number; amp?: number } & React.HTMLAttributes<SVGSVGElement>) {
  const body = useRef<SVGPathElement>(null), fins = useRef<SVGPathElement>(null), eyes = useRef<SVGPathElement>(null);
  useEffect(() => {
    let ph = Math.random() * 6;
    const draw = () => {
      const g = fishShape(ph, amp);
      body.current?.setAttribute("d", g.body);
      fins.current?.setAttribute("d", g.fins);
      eyes.current?.setAttribute("d", g.eyes);
    };
    draw();
    if (reduced()) return;
    const tick = (_t: number, dt: number) => { ph += Math.min(dt, 50) / 1000 * 8 * speed; draw(); };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [speed, amp]);
  return (
    <svg viewBox="-140 -38 148 76" className={className} aria-hidden {...rest}>
      <path ref={fins} fill="#fff" />
      <path ref={body} fill="#fff" />
      <path ref={eyes} fill="#000" />
    </svg>
  );
}

// ------------------------------------------------------------------ the pond
type Fish = {
  g: SVGGElement; body: SVGPathElement; fins: SVGPathElement; eyes: SVGPathElement;
  x: number; y: number; ang: number; spd: number; cruise: number; size: number; ph: number; wander: number; bend: number; amp: number;
};
type Pellet = { x: number; y: number; el: SVGCircleElement; born: number; vy: number };

/**
 * A pond of self-steering fish over its children. The fish layer uses
 * `mix-blend-mode: difference`, so put big text inside and the fish flip it as
 * they pass. The pond's own background should be set by the caller.
 */
export function SwimPond({ count = 7, className, children, style }: { count?: number; className?: string; children?: React.ReactNode; style?: React.CSSProperties }) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = root.current!, sv = svg.current!;
    const NS = "http://www.w3.org/2000/svg";
    let w = el.clientWidth, h = el.clientHeight;
    let k = Math.min(1.25, Math.max(0.55, w / 1300)); // px per local unit / 100
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const fish: Fish[] = [];
    const pellets: Pellet[] = [];
    const pointer = { x: 0, y: 0, on: false };

    for (let i = 0; i < count; i++) {
      const g = document.createElementNS(NS, "g");
      const fins = document.createElementNS(NS, "path"), body = document.createElementNS(NS, "path"), eyes = document.createElementNS(NS, "path");
      fins.setAttribute("fill", "#fff"); body.setAttribute("fill", "#fff"); eyes.setAttribute("fill", "#000");
      g.append(fins, body, eyes);
      sv.appendChild(g);
      const size = i === 0 ? 1.7 : i === 1 ? 1.25 : rnd(0.5, 1.05);
      fish.push({
        g, body, fins, eyes, size,
        x: rnd(0.12, 0.88) * w, y: rnd(0.2, 0.8) * h, ang: rnd(0, Math.PI * 2),
        spd: 60, cruise: rnd(55, 85) * (size > 1.2 ? 0.8 : 1), ph: rnd(0, 6), wander: rnd(0, Math.PI * 2), bend: 0, amp: rnd(0.09, 0.12),
      });
    }

    const draw = (f: Fish) => {
      const s = f.size * k;
      const g = fishShape(f.ph, f.amp, f.bend);
      f.body.setAttribute("d", g.body);
      f.fins.setAttribute("d", g.fins);
      f.eyes.setAttribute("d", g.eyes);
      f.g.setAttribute("transform", `translate(${r1(f.x)} ${r1(f.y)}) rotate(${r1((f.ang * 180) / Math.PI)}) scale(${s.toFixed(3)}) translate(55 0)`);
    };

    const resize = () => {
      w = el.clientWidth; h = el.clientHeight;
      k = Math.min(1.25, Math.max(0.55, w / 1300));
      sv.setAttribute("viewBox", `0 0 ${w} ${h}`);
      for (const f of fish) { f.x = Math.min(w, Math.max(0, f.x)); f.y = Math.min(h, Math.max(0, f.y)); }
    };
    resize();
    fish.forEach(draw);
    if (reduced()) return;

    const ripple = (x: number, y: number, r = 70) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", String(x)); c.setAttribute("cy", String(y));
      c.setAttribute("fill", "none"); c.setAttribute("stroke", "#fff"); c.setAttribute("stroke-width", "1.5");
      sv.insertBefore(c, sv.firstChild);
      gsap.fromTo(c, { attr: { r: 4 }, opacity: 0.9 }, { attr: { r }, opacity: 0, duration: 1.3, ease: "power2.out", onComplete: () => c.remove() });
    };

    const step = (_t: number, ms: number) => {
      const dt = Math.min(ms, 50) / 1000;
      const now = performance.now();
      // food drifts down a little and dissolves after a while
      for (let i = pellets.length - 1; i >= 0; i--) {
        const p = pellets[i];
        p.y += p.vy * dt;
        p.el.setAttribute("cy", r1(p.y).toString());
        if (now - p.born > 7000) { gsap.to(p.el, { opacity: 0, duration: 0.4, onComplete: () => p.el.remove() }); pellets.splice(i, 1); }
      }
      const m = Math.min(150, w * 0.12);
      for (const f of fish) {
        f.wander += (Math.random() - 0.5) * 3.2 * dt;
        let ax = Math.cos(f.wander), ay = Math.sin(f.wander);
        // stay in the pond
        if (f.x < m) ax += ((m - f.x) / m) * 3.2;
        if (f.x > w - m) ax -= ((f.x - (w - m)) / m) * 3.2;
        if (f.y < m * 0.7) ay += ((m * 0.7 - f.y) / (m * 0.7)) * 3.2;
        if (f.y > h - m * 0.7) ay -= ((f.y - (h - m * 0.7)) / (m * 0.7)) * 3.2;
        // keep apart
        for (const o of fish) {
          if (o === f) continue;
          const dx = f.x - o.x, dy = f.y - o.y, d = Math.hypot(dx, dy), r = (f.size + o.size) * 60 * k;
          if (d > 0 && d < r) { ax += (dx / d) * ((r - d) / r) * 2.6; ay += (dy / d) * ((r - d) / r) * 2.6; }
        }
        let want = f.cruise;
        // food first, then the pointer
        let food: Pellet | null = null, fd = Infinity;
        const reach = 55 * f.size * k, headX = f.x + Math.cos(f.ang) * reach, headY = f.y + Math.sin(f.ang) * reach;
        for (const p of pellets) { const d = Math.hypot(p.x - headX, p.y - headY); if (d < fd) { fd = d; food = p; } }
        if (food) {
          ax += ((food.x - headX) / fd) * 5; ay += ((food.y - headY) / fd) * 5;
          want = f.cruise * 2.8;
          if (fd < 10 * f.size * k + 8) {
            const i = pellets.indexOf(food);
            pellets.splice(i, 1);
            gsap.to(food.el, { attr: { r: 0 }, duration: 0.2, onComplete: () => food!.el.remove() });
            ripple(food.x, food.y, 26);
          }
        } else if (pointer.on) {
          const dx = pointer.x - f.x, dy = pointer.y - f.y, d = Math.hypot(dx, dy) || 1;
          if (d < 520) {
            const near = 70 * f.size * k;
            if (d > near) { const pull = 0.5 + 1.8 * (1 - d / 520); ax += (dx / d) * pull; ay += (dy / d) * pull; want = f.cruise * 1.5; }
            else { ax += (-dy / d) * 1.4 - (dx / d) * 0.6; ay += (dx / d) * 1.4 - (dy / d) * 0.6; } // circle round it
          }
        }
        // steer: limited turn rate, the body curves into the turn
        const desired = Math.atan2(ay, ax);
        let da = desired - f.ang;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const max = (food ? 4.2 : 2.3) * dt;
        const turn = Math.max(-max, Math.min(max, da));
        f.ang += turn;
        const tb = Math.max(-0.28, Math.min(0.28, (turn / (dt || 1)) * 0.075));
        f.bend += (tb - f.bend) * Math.min(1, dt * 5);
        f.spd += (want - f.spd) * Math.min(1, dt * (food ? 3 : 1.4));
        f.x += Math.cos(f.ang) * f.spd * dt;
        f.y += Math.sin(f.ang) * f.spd * dt;
        f.ph += dt * (4.5 + f.spd / 16);
        draw(f);
      }
    };

    let running = false;
    const start = () => { if (!running) { running = true; gsap.ticker.add(step); } };
    const stop = () => { if (running) { running = false; gsap.ticker.remove(step); } };
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: "100px" });
    io.observe(el);
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const local = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const move = (e: PointerEvent) => { const p = local(e); pointer.x = p.x; pointer.y = p.y; pointer.on = e.pointerType === "mouse"; };
    const leave = () => { pointer.on = false; };
    const feed = (e: PointerEvent) => {
      const p = local(e);
      ripple(p.x, p.y, 90);
      for (let i = 0; i < 6; i++) {
        const c = document.createElementNS(NS, "circle");
        const x = p.x + rnd(-38, 38), y = p.y + rnd(-26, 26);
        c.setAttribute("cx", String(x)); c.setAttribute("cy", String(y)); c.setAttribute("r", "0"); c.setAttribute("fill", "#fff");
        sv.appendChild(c);
        gsap.to(c, { attr: { r: rnd(2.5, 4.2) }, duration: 0.3, delay: i * 0.03, ease: "back.out(3)" });
        pellets.push({ x, y, el: c, born: performance.now(), vy: rnd(4, 10) });
      }
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", feed);
    return () => {
      stop(); io.disconnect(); ro.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", feed);
      fish.forEach((f) => f.g.remove());
      pellets.forEach((p) => p.el.remove());
    };
  }, [count]);

  return (
    <div ref={root} className={className} style={{ position: "relative", isolation: "isolate", ...style }}>
      {children}
      <svg ref={svg} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", mixBlendMode: "difference", zIndex: 5 }} />
    </div>
  );
}
