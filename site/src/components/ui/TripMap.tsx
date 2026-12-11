"use client";
// The boat's GPS track on real satellite imagery of the ECR coast (Sentinel-2, tiles under
// public/media/map, fetched by scripts/map-tiles.mjs). The camera frames the kuppam and the
// track, distance rings in real kilometres ripple out from the beach, the route draws itself
// and a boat glides out to the furthest point. With `live`, the boat is still out there, pulsing.

import { useLayoutEffect, useRef, useState } from "react";
import { gsap, reduced, useGSAP } from "@/lib/gsap";
import { asset } from "@/lib/db";
import s from "./tripmap.module.css";

export type TripLike = { kuppam: string; lat0: number; lng0: number; lats: number[]; lngs: number[]; km: number; hours?: number; ok?: boolean };

// Web Mercator, in pixels of zoom 14 (the sharpest tiles we keep)
const Z = 14, WORLD = 256 * 2 ** Z;
const mx = (lng: number) => ((lng + 180) / 360) * WORLD;
const my = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD;
const metresPerPx = (lat: number) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** Z;

// Tiles on disk: keep in step with REGIONS in scripts/map-tiles.mjs. Coarse and wide first.
const TILE_SETS = [
  { z: 11, x0: 1478, x1: 1483, y0: 946, y1: 952 },
  { z: 13, x0: 5917, x1: 5928, y0: 3792, y1: 3803 },
  { z: 14, x0: 11839, x1: 11853, y0: 7590, y1: 7601 },
];
type View = { k: number; left: number; top: number; w: number; h: number };

/** The tiles of one set that fall inside the view, or null when the view runs past what we have. */
function tilesFor(set: (typeof TILE_SETS)[number], v: View, partial: boolean) {
  const size = 256 * 2 ** (Z - set.z); // one tile, in zoom-14 pixels
  const a = Math.floor(v.left / size), b = Math.floor((v.left + v.w / v.k) / size);
  const c = Math.floor(v.top / size), d = Math.floor((v.top + v.h / v.k) / size);
  if (!partial && (a < set.x0 || b > set.x1 || c < set.y0 || d > set.y1)) return null;
  const out: { key: string; href: string; x: number; y: number; s: number }[] = [];
  for (let x = Math.max(a, set.x0); x <= Math.min(b, set.x1); x++) {
    for (let y = Math.max(c, set.y0); y <= Math.min(d, set.y1); y++) {
      out.push({ key: `${set.z}/${x}/${y}`, href: asset(`/media/map/${set.z}/${x}/${y}.jpg`), x: (x * size - v.left) * v.k, y: (y * size - v.top) * v.k, s: size * v.k });
    }
  }
  return out;
}

const niceStep = (km: number) => [0.25, 0.5, 1, 2, 5, 10, 20].find((st) => st >= km) ?? 20;

export function TripMap({ trip, live = false, dark = false, height = 240, className }: { trip: TripLike; live?: boolean; dark?: boolean; height?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      // inside the border: the svg fills exactly this box, so the viewBox matches it 1:1
      const w = el.clientWidth, h = el.clientHeight;
      if (w && h) setBox((b) => (b && b.w === w && b.h === h ? b : { w, h }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hasTrack = trip.lats.length > 1;
  // the intro plays once per track; a resize just redraws in place
  const played = useRef("");
  // (a live track grows every minute: it keeps its key so the boat just moves on)
  const key = live ? `live|${trip.kuppam}|${trip.lat0}` : trip.lats.join(",");

  useGSAP(() => {
    if (!box || played.current === key || reduced()) return;
    const el = ref.current!;
    const route = el.querySelector("[data-route]");
    const home = el.querySelector("[data-home]");
    const origin = `${home?.getAttribute("cx")} ${home?.getAttribute("cy")}`;
    const tl = gsap.timeline({ delay: 0.2, onComplete: () => { played.current = key; } });
    tl.from(el.querySelector("[data-sat]"), { scale: 1.08, svgOrigin: origin, duration: 2.4, ease: "expo.out" }, 0);
    tl.from(el.querySelectorAll("[data-ring]"), { scale: 0, svgOrigin: origin, opacity: 0, duration: 1.6, stagger: 0.12, ease: "expo.out" }, 0);
    if (route && hasTrack) {
      const n = trip.lats.length, far = trip.lngs.indexOf(Math.max(...trip.lngs));
      tl.from(route, { drawSVG: "0%", duration: 1.8, ease: "power2.inOut" }, 0.2);
      tl.from(el.querySelectorAll("[data-pt]"), { scale: 0, transformOrigin: "center", duration: 0.4, stagger: 0.06, ease: "back.out(3)" }, 0.4);
      tl.fromTo(el.querySelector("[data-boat]"), { opacity: 0 }, {
        opacity: 1, duration: 1.8, ease: "power2.inOut",
        motionPath: { path: route as SVGPathElement, align: route as SVGPathElement, alignOrigin: [0.5, 0.5], autoRotate: true, end: live ? 1 : (far + 0.0001) / (n - 1) },
      }, 0.2);
      tl.from(el.querySelectorAll("[data-label]"), { opacity: 0, y: 8, duration: 0.6, stagger: 0.1 }, 1.4);
    }
  }, { scope: ref, dependencies: [box?.w, box?.h, key], revertOnUpdate: true });

  const cls = `${s.map} ${dark ? s.dark : ""} ${className ?? ""}`;
  if (!box) return <div ref={ref} className={cls} style={{ height }} />;

  // ---- frame the kuppam and the track
  const W = box.w, H = box.h;
  const HX = mx(trip.lng0), HY = my(trip.lat0);
  const P = hasTrack ? trip.lats.map((la, i) => [mx(trip.lngs[i]), my(la)] as const) : [];
  const xs = [HX, ...P.map((p) => p[0])], ys = [HY, ...P.map((p) => p[1])];
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const bw = Math.max(maxX - minX, 1), bh = Math.max(maxY - minY, 1);
  const roomy = W >= 600; // small cards drop the compass, the coordinates and the long credit
  // screen px per zoom-14 px, leaving room above for the "km out" label and below for the kuppam's;
  // past ~1.7 the 10 m imagery goes soft
  // where the westmost point (the beach) sits: at least enough land on the left for the kuppam's name
  const lo = Math.min(Math.max(W * 0.14, 112), W * 0.36);
  const k = Math.min(Math.min(W * 0.6, W - lo - 46) / bw, Math.max(H - 110, H * 0.4) / bh, 1.7);
  const sx0 = Math.max(lo, Math.min((W - bw * k) / 2, Math.max(W * 0.3, lo)));
  const view: View = { k, left: minX - sx0 / k, top: (minY + maxY) / 2 - (H / 2 + 8) / k, w: W, h: H };
  const at = (X: number, Y: number) => [(X - view.left) * k, (Y - view.top) * k] as const;

  // sharpest tiles that cover the whole view, over a coarse layer that covers everything
  const ideal = Z + Math.log2(k);
  const detail = TILE_SETS.slice(1).filter((t) => t.z <= Math.ceil(ideal + 0.25)).reverse().map((t) => tilesFor(t, view, false)).find(Boolean) ?? [];
  const base = tilesFor(TILE_SETS[0], view, true) ?? [];

  const pts = P.map(([X, Y]) => at(X, Y));
  // GPS fixes joined by a Catmull-Rom curve: a boat's wake bends, it doesn't zigzag
  const f = (v: number) => v.toFixed(1);
  const d = pts.map(([x, y], i) => {
    if (!i) return `M${f(x)} ${f(y)}`;
    const [x0, y0] = pts[i - 2] ?? pts[i - 1], [x1, y1] = pts[i - 1], [x3, y3] = pts[i + 1] ?? [x, y];
    return `C${f(x1 + (x - x0) / 6)} ${f(y1 + (y - y0) / 6)} ${f(x - (x3 - x1) / 6)} ${f(y - (y3 - y1) / 6)} ${f(x)} ${f(y)}`;
  }).join(" ");
  const [hx, hy] = at(HX, HY);
  const far = hasTrack ? trip.lngs.indexOf(Math.max(...trip.lngs)) : 0;
  const end = live ? pts.length - 1 : far;
  const [bx, by] = pts[end] ?? [hx, hy];
  const [px, py] = pts[Math.max(0, end - 1)] ?? [hx - 1, hy];
  const angle = (Math.atan2(by - py, bx - px) * 180) / Math.PI;
  const ok = trip.ok !== false;
  const lx = hx > 100 ? hx - 14 : hx + 14; // kuppam label: on the land side when it fits

  // distance rings and scale bar in real kilometres
  const pxPerKm = (1000 / metresPerPx(trip.lat0)) * k;
  const step = niceStep(W / pxPerKm / 6);
  const rings = Array.from({ length: Math.ceil((W - hx) / (step * pxPerKm)) + 1 }, (_, i) => (i + 1) * step);
  const bar = [20, 10, 5, 2, 1, 0.5, 0.25, 0.1].find((st) => st * pxPerKm <= (roomy ? 120 : 70)) ?? 0.1; // the longest round length that fits
  const fmt = (km: number) => (km < 1 ? `${km * 1000} m` : `${km} km`);
  const deg = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}°${v >= 0 ? pos : neg}`;

  return (
    <div ref={ref} className={cls} style={{ height }}>
      {/* slice: if the box is a pixel or two off from the last measure, crop rather than letterbox */}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Satellite map of the GPS track from ${trip.kuppam}, ${trip.km} km out`}>
        <defs>
          <radialGradient id="tm-vignette" gradientUnits="userSpaceOnUse" cx={W / 2} cy={H / 2} r={Math.hypot(W, H) * 0.5}>
            <stop offset="55%" stopColor="#050826" stopOpacity="0" />
            <stop offset="100%" stopColor="#050826" stopOpacity={dark ? 0.55 : 0.4} />
          </radialGradient>
          <filter id="tm-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>

        <g data-sat>
          {base.map((t) => <image key={t.key} href={t.href} x={t.x} y={t.y} width={t.s + 0.6} height={t.s + 0.6} preserveAspectRatio="none" />)}
          {detail.map((t) => <image key={t.key} href={t.href} x={t.x} y={t.y} width={t.s + 0.6} height={t.s + 0.6} preserveAspectRatio="none" />)}
        </g>
        <rect x={-40} y={-40} width={W + 80} height={H + 80} className={s.tint} />
        <rect x={-40} y={-40} width={W + 80} height={H + 80} fill="url(#tm-vignette)" />

        {rings.map((km) => (
          <g key={km} data-ring>
            <circle cx={hx} cy={hy} r={km * pxPerKm} className={s.contour} />
            {hy - km * pxPerKm * 0.72 > 22 && <text x={hx + km * pxPerKm * 0.69} y={hy - km * pxPerKm * 0.72} className={s.ringLabel}>{fmt(km)}</text>}
          </g>
        ))}

        <text x={W - 16} y={H - 30} textAnchor="end" className={s.tiny}>BAY OF BENGAL</text>
        <text x={W - 16} y={H - 12} textAnchor="end" className={s.credit}>{roomy ? "Sentinel-2 cloudless 2016 · s2maps.eu by EOX (CC BY 4.0)" : "Sentinel-2 · EOX s2maps.eu (CC BY)"}</text>
        {roomy && <g className={s.compass} transform={`translate(${W - 32} 34)`}><circle r="14" /><path d="M0 -10 L4 0 L0 10 L-4 0 Z" /><text y="-17" textAnchor="middle">N</text></g>}
        <g className={s.scale} transform={`translate(16 ${H - 16})`}>
          <path d={`M0 -5 V0 H${bar * pxPerKm} V-5`} />
          <text x={bar * pxPerKm + 6} y="0">{fmt(bar)}</text>
        </g>

        {hasTrack && <path d={d} className={`${s.routeGlow} ${ok ? "" : s.bad}`} filter="url(#tm-glow)" />}
        {hasTrack && <path data-route d={d} className={`${s.route} ${ok ? "" : s.bad}`} />}
        {hasTrack && pts.map(([x, y], i) => i % 2 === 0 && i > 0 && <circle key={i} data-pt cx={x} cy={y} r="2.6" className={s.pt} />)}

        <g data-label>
          <circle data-home cx={hx} cy={hy} r="7" className={s.home} />
          {/* on the land side, below the dot; above it when the bottom edge is too close */}
          <text x={lx} y={hy + (hy + 28 + (roomy ? 15 : 0) > H - 40 ? -14 - (roomy ? 15 : 0) : 26)} textAnchor={hx > 100 ? "end" : "start"} className={s.place}>{trip.kuppam}
            {roomy && <tspan x={lx} dy="15" className={s.coord}>{deg(trip.lat0, "N", "S")} {deg(trip.lng0, "E", "W")}</tspan>}
          </text>
        </g>
        {hasTrack && !live && (
          <g data-label>
            {by - 38 > 16 ? (
              <><line x1={bx} y1={by - 12} x2={bx} y2={by - 30} className={s.tick} /><text x={bx} y={by - 38} textAnchor="middle" className={s.place}>{trip.km} km out</text></>
            ) : (
              <><line x1={bx} y1={by + 12} x2={bx} y2={by + 26} className={s.tick} /><text x={bx} y={by + 42} textAnchor="middle" className={s.place}>{trip.km} km out</text></>
            )}
          </g>
        )}
        {hasTrack && (
          <g data-boat transform={`translate(${bx} ${by}) rotate(${angle})`}>
            {live && <circle r="16" className={s.ping} />}
            <path d="M-11 -5 L9 -5 L13 0 L9 5 L-11 5 Z" className={s.boat} />
            <rect x="-6" y="-3" width="7" height="6" rx="1" className={s.cabin} />
          </g>
        )}
      </svg>
    </div>
  );
}
