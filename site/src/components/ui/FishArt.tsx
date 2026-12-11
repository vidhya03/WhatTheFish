import { FISH_PHOTO } from "@/lib/media";
// Flat, duotone fish illustrations drawn from a few numbers per species, so
// every fish in the catalogue has a consistent, branded picture. Real photos
// shipped with the project are used where they exist (FishPhoto).

import { MEDIA } from "@/lib/data";
import { Img } from "./Media";

type Tail = "round" | "fork" | "lunate" | "square";
type Spec = { h: number; head: number; tail: Tail; tile: string; ink: string; spots?: boolean; bars?: number; stripe?: boolean; snout?: number };

const T = { blue: "#1626d6", ink: "#0a0d26", bone: "#f2efe6", coral: "#ff6a45", sand: "#e9e4d6", deep: "#0c1478" };
const SPECS: Record<string, Spec> = {
  grouper: { h: 33, head: 0.7, tail: "round", tile: T.blue, ink: T.bone, spots: true },
  seer: { h: 19, head: 0.35, tail: "lunate", tile: T.ink, ink: T.bone, bars: 6 },
  snapper: { h: 31, head: 0.5, tail: "fork", tile: T.coral, ink: T.ink },
  trevally: { h: 37, head: 0.55, tail: "lunate", tile: T.deep, ink: T.bone, stripe: true },
  barracuda: { h: 13, head: 0.2, tail: "fork", tile: T.sand, ink: T.blue, bars: 9, snout: 1 },
  pomfret: { h: 46, head: 0.9, tail: "lunate", tile: T.bone, ink: T.blue },
  mackerel: { h: 18, head: 0.4, tail: "fork", tile: T.blue, ink: T.bone, bars: 11 },
  anchovy: { h: 11, head: 0.45, tail: "fork", tile: T.sand, ink: T.ink, stripe: true },
  salmon: { h: 24, head: 0.55, tail: "fork", tile: T.ink, ink: T.coral },
  leatherjacket: { h: 29, head: 0.3, tail: "square", tile: T.coral, ink: T.bone, snout: 1, spots: true },
  kumara: { h: 20, head: 0.45, tail: "fork", tile: T.deep, ink: T.bone, stripe: true },
};
const fallback: Spec = { h: 26, head: 0.5, tail: "fork", tile: T.blue, ink: T.bone };

export function fishTile(skey?: string) { return (SPECS[skey ?? ""] ?? fallback).tile; }

export function FishArt({ skey, className, title, plain = false }: { skey?: string; className?: string; title?: string; plain?: boolean }) {
  const sp = SPECS[skey ?? ""] ?? fallback;
  const W = 200, cy = 60, h = sp.h;
  const hx = 186 - (sp.snout ? 0 : 4), tb = 46; // head tip, tail base
  const bow = 18 + sp.head * 22;
  const body = [
    `M${hx} ${cy}`,
    `C${hx - bow} ${cy - h * 0.95} ${W * 0.5} ${cy - h * 1.05} ${tb} ${cy - h * 0.3}`,
    tailPath(sp.tail, tb, cy, h),
    `C${W * 0.5} ${cy + h * 1.05} ${hx - bow} ${cy + h * 0.95} ${hx} ${cy}`,
    "Z",
  ].join(" ");
  const fin = `M${W * 0.66} ${cy - h * 0.86} Q${W * 0.52} ${cy - h * 1.62} ${W * 0.36} ${cy - h * 0.66} Z`;
  const fin2 = `M${W * 0.6} ${cy + h * 0.8} Q${W * 0.5} ${cy + h * 1.34} ${W * 0.42} ${cy + h * 0.72} Z`;
  const ex = hx - 20 - sp.head * 6, ey = cy - h * 0.2, er = Math.max(3.2, h * 0.12);
  return (
    <svg viewBox={`0 0 ${W} 120`} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {!plain && <rect width={W} height="120" fill={sp.tile} />}
      {!plain && <g opacity="0.14" stroke={sp.ink} fill="none" strokeWidth="1.2">
        <path d="M-10 102 Q 25 94 60 102 T 130 102 T 210 102" />
        <path d="M-10 112 Q 25 104 60 112 T 130 112 T 210 112" />
      </g>}
      <g fill={sp.ink}>
        <path d={fin} />
        <path d={fin2} opacity="0.85" />
        <path d={body} />
      </g>
      <g fill={sp.tile} stroke={sp.tile}>
        {sp.spots && [[0.62, -0.3], [0.52, 0.15], [0.44, -0.4], [0.7, 0.3], [0.36, 0.05], [0.58, 0.55]].map(([x, y], i) =>
          <circle key={i} cx={W * x} cy={cy + h * y} r={Math.max(1.6, h * 0.075)} stroke="none" opacity="0.55" />)}
        {sp.bars && Array.from({ length: sp.bars }, (_, i) => {
          const x = tb + 18 + i * ((hx - tb - 46) / sp.bars!);
          return <path key={i} d={`M${x} ${cy - h * 0.7} q4 ${h * 0.35} 0 ${h * 0.7}`} fill="none" strokeWidth="2" opacity="0.5" />;
        })}
        {sp.stripe && <path d={`M${tb + 6} ${cy + 1} Q ${W * 0.55} ${cy - h * 0.2} ${hx - 26} ${cy - h * 0.05}`} fill="none" strokeWidth="2.4" opacity="0.6" />}
        <path d={`M${hx - 30 - sp.head * 8} ${cy - h * 0.62} Q ${hx - 40 - sp.head * 8} ${cy} ${hx - 30 - sp.head * 8} ${cy + h * 0.6}`} fill="none" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx={ex} cy={ey} r={er} stroke="none" />
      </g>
      <circle cx={ex + er * 0.3} cy={ey - er * 0.3} r={er * 0.35} fill={sp.ink} />
    </svg>
  );
}

function tailPath(tail: Tail, tb: number, cy: number, h: number) {
  const top = cy - h * 0.3, bot = cy + h * 0.3;
  switch (tail) {
    case "round": return `C${tb - 30} ${cy - h * 1.05} ${tb - 30} ${cy + h * 1.05} ${tb} ${bot}`;
    case "lunate": return `L${tb - 34} ${top - h * 0.95} Q${tb - 14} ${cy} ${tb - 34} ${bot + h * 0.95} L${tb} ${bot}`;
    case "square": return `L${tb - 24} ${top - h * 0.5} L${tb - 24} ${bot + h * 0.5} L${tb} ${bot}`;
    default: return `L${tb - 30} ${top - h * 0.7} L${tb - 16} ${cy} L${tb - 30} ${bot + h * 0.7} L${tb} ${bot}`;
  }
}

/** The real product photo for this fish (every species has one, see lib/media.ts). */
export function FishPhoto({ skey, alt, className, style, src, sizes }: { skey?: string; alt?: string; className?: string; style?: React.CSSProperties; src?: string | null; sizes?: string }) {
  const img = src ?? FISH_PHOTO[skey ?? ""] ?? MEDIA[skey ?? ""]?.img;
  if (img) return <Img src={img} alt={alt ?? ""} className={className} style={{ objectFit: "cover", ...style }} sizes={sizes} />;
  return <FishArt skey={skey} className={className} title={alt} />;
}
