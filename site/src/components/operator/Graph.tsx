"use client";
// The graph, drawn in 2D: a small force simulation (repulsion, springs,
// gravity) lays out every node, SVG draws it. Drag nodes, scroll to zoom, drag
// the background to pan, hover to light up a node's neighbours, click for its
// properties. Below it, a read-only Cypher console.

import { Crosshair, Play, RotateCcw, TerminalSquare } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Segmented, Switch } from "@/components/ui/bits";
import { qRead, type Row } from "@/lib/db";
import { catches, fullGraph, graphView, type GraphData } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import { Head } from "./common";
import s from "./op.module.css";

const COLOR: Record<string, string> = {
  Fisherman: "#1626d6", Boat: "#4f5dff", Trip: "#8f97ff", Catch: "#ff6a45", Species: "#0c8a5b", Scan: "#b87700",
  Customer: "#0a0d26", Pack: "#d23b2b", Payout: "#7c3aed", Kuppam: "#8c8778", Cleaner: "#0e9f9f", Courier: "#c2410c",
};
const R: Record<string, number> = { Catch: 15, Fisherman: 12, Boat: 11, Kuppam: 11, Customer: 9, Pack: 9, Species: 9, Trip: 8, Scan: 7, Payout: 8, Cleaner: 10, Courier: 10 };
const ALWAYS = new Set(["Catch", "Fisherman", "Boat", "Kuppam", "Customer", "Species", "Cleaner", "Courier"]);
const DEMAND = ["WANTS", "BID", "OFFERED_TO", "BOUGHT"];

type N = { id: string; type: string; label: string; props: Row; x: number; y: number; vx: number; vy: number; fx: number | null; fy: number | null; r: number; deg?: number };
type E = { s: N; t: N; type: string; i: number };

export function GraphTab() {
  const cs = useQuery(catches) ?? [];
  const [mode, setMode] = useState<"all" | "catch">("all");
  const [cid, setCid] = useState<string>("");
  const [demand, setDemand] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const focus = cid || cs[0]?.id || "";
  const data = useQuery(() => (mode === "catch" && focus ? graphView(focus) : fullGraph(demand ? ["NOTIFY"] : ["NOTIFY", ...DEMAND])), [mode, focus, demand]);
  const shown = useMemo<GraphData | undefined>(() => {
    if (!data) return data;
    const nodes = data.nodes.filter((n) => !hidden.has(n.type));
    const ids = new Set(nodes.map((n) => n.id));
    return { nodes, edges: data.edges.filter((e) => ids.has(e.s) && ids.has(e.t)) };
  }, [data, hidden]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const n of data?.nodes ?? []) m[n.type] = (m[n.type] ?? 0) + 1;
    return m;
  }, [data]);

  return (
    <>
      <Head n="06" eyebrow="The graph" title={<>Everything, <span className="serif" style={{ textTransform: "none" }}>connected</span></>}
        sub="Boats, trips, catches, scans, customers, packs and payouts are nodes; what happened between them are the lines. This is the same graph every screen reads and writes." />
      <div className={s.gBar}>
        <Segmented<"all" | "catch"> value={mode} onChange={setMode} options={[{ value: "all", label: "Whole graph" }, { value: "catch", label: "One catch" }]} />
        {mode === "catch" ? (
          <select className="input" style={{ width: "auto", minWidth: 260 }} value={focus} onChange={(e) => setCid(e.target.value)} aria-label="Catch">
            {cs.map((c) => <option key={c.id} value={c.id}>{c.species} · {c.boat} · {c.id}</option>)}
          </select>
        ) : (
          <label className="row small" style={{ "--gap": "10px" } as React.CSSProperties}><Switch checked={demand} onChange={setDemand} label="Show demand" /> Show demand (wants, bids, offers)</label>
        )}
        <div className={s.legend}>
          {Object.keys(COLOR).filter((t) => counts[t]).map((t) => (
            <button key={t} type="button" className={`${s.legendItem} ${hidden.has(t) ? s.legendOff : ""}`} aria-pressed={!hidden.has(t)}
              onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(t)) n.delete(t); else n.add(t); return n; })}>
              <i style={{ background: COLOR[t] }} />{t}<small>{counts[t]}</small>
            </button>
          ))}
        </div>
      </div>
      {shown && <ForceGraph data={shown} />}
      <Console />
    </>
  );
}

// ------------------------------------------------------------ the force layout
function ForceGraph({ data }: { data: GraphData }) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const sim = useRef<{ nodes: N[]; edges: E[]; alpha: number; byId: Map<string, N> }>({ nodes: [], edges: [], alpha: 1, byId: new Map() });
  const view = useRef({ x: 0, y: 0, k: 1 });
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 1000, h: 640 });

  // build / rebuild the simulation, keeping positions of nodes we already had
  const model = useMemo(() => {
    const old = sim.current.byId;
    const byId = new Map<string, N>();
    const types = Object.keys(COLOR);
    const nodes: N[] = data.nodes.map((raw, i) => {
      const n = { ...raw, id: String(raw.id) }; // relate ids arrive as numbers; the DOM hands strings back
      const o = old.get(n.id);
      const ang = (types.indexOf(n.type) / types.length) * Math.PI * 2 + i * 0.37;
      const rad = 120 + (i % 7) * 26;
      const node: N = o ? { ...o, label: n.label, props: n.props } : { id: n.id, type: n.type, label: n.label, props: n.props, x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, vx: 0, vy: 0, fx: null, fy: null, r: R[n.type] ?? 9 };
      byId.set(n.id, node);
      return node;
    });
    const edges: E[] = data.edges.flatMap((e, i) => { const a = byId.get(String(e.s)), b = byId.get(String(e.t)); return a && b ? [{ s: a, t: b, type: e.type, i }] : []; });
    for (const n of nodes) n.deg = 0;
    for (const e of edges) { e.s.deg!++; e.t.deg!++; }
    const fresh = nodes.filter((n) => !old.has(n.id)).length;
    sim.current = { nodes, edges, byId, alpha: fresh > nodes.length * 0.3 ? 1 : 0.5 };
    if (fresh > nodes.length * 0.3) for (let i = 0; i < 160; i++) step(sim.current, 0.9); // settle most of it before the first paint
    return { nodes, edges };
  }, [data]);

  const nbrs = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of model.edges) {
      if (!m.has(e.s.id)) m.set(e.s.id, new Set());
      if (!m.has(e.t.id)) m.set(e.t.id, new Set());
      m.get(e.s.id)!.add(e.t.id); m.get(e.t.id)!.add(e.s.id);
    }
    return m;
  }, [model]);

  // size + centre
  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      setSize({ w, h });
      if (view.current.x === 0 && view.current.y === 0) view.current = { x: w / 2, y: h / 2, k: Math.min(1, w / 1100) };
      apply();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = () => { const v = view.current, g = world.current; if (!g) return; g.setAttribute("transform", `translate(${v.x} ${v.y}) scale(${v.k})`); g.style.setProperty("--ik", String(Math.min(2.2, 1 / v.k))); };

  // the animation loop: step the physics while it's warm, then paint positions
  useEffect(() => {
    let raf = 0, still = false;
    const paint = () => {
      const g = world.current;
      if (!g) return;
      const S = sim.current;
      // once the layout has settled (and been painted once at rest) there is nothing to move:
      // skip the DOM writes until a drag or new data warms the physics up again
      const warm = S.alpha > 0.015;
      if (!warm && still) { raf = requestAnimationFrame(paint); return; }
      still = !warm;
      if (warm) { step(S, S.alpha); S.alpha *= 0.975; }
      const ns = g.querySelectorAll<SVGGElement>("[data-n]");
      ns.forEach((el) => { const n = S.byId.get(el.dataset.n!); if (n) el.setAttribute("transform", `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`); });
      g.querySelectorAll<SVGLineElement>("[data-e]").forEach((el) => {
        const e = S.edges[Number(el.dataset.e)];
        if (!e) return;
        el.setAttribute("x1", e.s.x.toFixed(1)); el.setAttribute("y1", e.s.y.toFixed(1)); el.setAttribute("x2", e.t.x.toFixed(1)); el.setAttribute("y2", e.t.y.toFixed(1));
      });
      g.querySelectorAll<SVGTextElement>("[data-el]").forEach((el) => {
        const e = S.edges[Number(el.dataset.el)];
        if (e) { el.setAttribute("x", ((e.s.x + e.t.x) / 2).toFixed(1)); el.setAttribute("y", ((e.s.y + e.t.y) / 2).toFixed(1)); }
      });
      raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
  }, [model]);

  // zoom with the wheel, pan by dragging the background, drag nodes
  useEffect(() => {
    const el = svg.current!;
    const toWorld = (cx: number, cy: number) => { const r = el.getBoundingClientRect(), v = view.current; return { x: (cx - r.left - v.x) / v.k, y: (cy - r.top - v.y) / v.k }; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect(), v = view.current;
      const k = Math.min(3.5, Math.max(0.25, v.k * Math.exp(-e.deltaY * 0.0015)));
      const px = e.clientX - r.left, py = e.clientY - r.top;
      v.x = px - ((px - v.x) / v.k) * k; v.y = py - ((py - v.y) / v.k) * k; v.k = k;
      apply();
    };
    let drag: { n?: N; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => {
      const t = (e.target as Element).closest<SVGGElement>("[data-n]");
      const n = t ? sim.current.byId.get(t.dataset.n!) : undefined;
      drag = { n, sx: e.clientX, sy: e.clientY, vx: view.current.x, vy: view.current.y, moved: false };
      el.setPointerCapture(e.pointerId);
      if (n) { const p = toWorld(e.clientX, e.clientY); n.fx = p.x; n.fy = p.y; sim.current.alpha = Math.max(sim.current.alpha, 0.3); }
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
      if (drag.n) { const p = toWorld(e.clientX, e.clientY); drag.n.fx = p.x; drag.n.fy = p.y; sim.current.alpha = Math.max(sim.current.alpha, 0.25); }
      else { view.current.x = drag.vx + e.clientX - drag.sx; view.current.y = drag.vy + e.clientY - drag.sy; apply(); }
    };
    const up = () => {
      if (!drag) return;
      if (drag.n) { drag.n.fx = null; drag.n.fy = null; if (!drag.moved) setPicked(drag.n.id); }
      else if (!drag.moved) setPicked(null);
      drag = null;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => { el.removeEventListener("wheel", wheel); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fit = () => {
    const ns = sim.current.nodes;
    if (!ns.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of ns) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); }
    const k = Math.max(0.5, Math.min(1.6, 0.92 * Math.min(size.w / (x1 - x0 + 80), size.h / (y1 - y0 + 80))));
    view.current = { k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: size.h / 2 - ((y0 + y1) / 2) * k };
    apply();
  };
  // fit once the first layout has settled
  useEffect(() => { const t = setTimeout(fit, 60); return () => clearTimeout(t); }, [model, size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  const lit = hover ?? picked;
  const near = lit ? nbrs.get(lit) ?? new Set<string>() : null;
  const sel = picked ? sim.current.byId.get(picked) : null;

  return (
    <div className={s.gLayout}>
      <div ref={wrap} className={s.gWrap} data-lenis-prevent>
        <svg ref={svg} className={s.gSvg} width={size.w} height={size.h} role="img" aria-label="Interactive graph of the whole supply chain">
          <defs>
            <pattern id="op-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(10,13,38,.12)" /></pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#op-dots)" />
          <g ref={world}>
            <g>
              {model.edges.map((e, idx) => {
                const on = lit && (e.s.id === lit || e.t.id === lit);
                return <line key={e.i} data-e={idx} className={`${s.gEdge} ${lit ? (on ? s.gOn : s.gDim) : ""}`} />;
              })}
            </g>
            <g>
              {model.edges.map((e, idx) => {
                const on = lit && (e.s.id === lit || e.t.id === lit);
                return <text key={e.i} data-el={idx} className={`${s.gEdgeLabel} ${on ? s.gShow : ""}`} textAnchor="middle" dy="-3">{e.type}</text>;
              })}
            </g>
            <g>
              {model.nodes.map((n) => {
                const on = !lit || n.id === lit || near?.has(n.id);
                return (
                  <g key={n.id} data-n={n.id} className={`${s.gNode} ${on ? "" : s.gDim} ${n.id === picked ? s.gPicked : ""}`}
                    onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)}>
                    <circle r={n.r + 5} className={s.gHalo} style={{ fill: COLOR[n.type] }} />
                    <circle r={n.r} style={{ fill: COLOR[n.type] }} />
                    {(ALWAYS.has(n.type) || n.id === lit || near?.has(n.id)) && <text y={n.r + 3} dy="0.9em" textAnchor="middle" className={s.gLabel}>{short(n.label)}</text>}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
        <div className={s.gTools}>
          <button className="icon-btn" onClick={fit} aria-label="Fit the graph" title="Fit"><Crosshair size={16} /></button>
          <button className="icon-btn" onClick={() => { sim.current.alpha = 1; }} aria-label="Shake the layout" title="Re-run the layout"><RotateCcw size={16} /></button>
        </div>
        <p className={s.gHint}>Scroll to zoom · drag to pan · drag a node · click for details</p>
      </div>
      <aside className={`card ${s.gPanel}`}>
        {sel ? (
          <>
            <div className="row" style={{ "--gap": "10px" } as React.CSSProperties}>
              <span className={s.gDot} style={{ background: COLOR[sel.type] }} />
              <span className="badge outline">{sel.type}</span>
            </div>
            <h3 className={s.gTitle}>{sel.label}</h3>
            <dl className={s.props} data-lenis-prevent>
              {Object.entries(sel.props).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></div>
              ))}
            </dl>
            <p className="eyebrow plain" style={{ marginTop: 16 }}>Connected to</p>
            <div className={s.links}>
              {model.edges.filter((e) => e.s.id === sel.id || e.t.id === sel.id).slice(0, 40).map((e) => {
                const o = e.s.id === sel.id ? e.t : e.s;
                return (
                  <button key={e.i} type="button" onClick={() => setPicked(o.id)} className={s.linkBtn}>
                    <span className={s.gDot} style={{ background: COLOR[o.type] }} />
                    <span className="mono tiny">{e.s.id === sel.id ? "→" : "←"} {e.type}</span>
                    <b>{short(o.label, 26)}</b>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
            <p className="eyebrow plain">{model.nodes.length} nodes · {model.edges.length} relationships</p>
            <h3 className={s.gTitle}>Click any node</h3>
            <p className="small muted">Its properties and every line out of it show up here. Hover a node to light up its neighbours; turn node types on and off in the legend.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function step(S: { nodes: N[]; edges: E[] }, alpha: number) {
  const ns = S.nodes, n = ns.length;
  // repulsion between every pair
  for (let i = 0; i < n; i++) {
    const a = ns[i];
    for (let j = i + 1; j < n; j++) {
      const b = ns[j];
      let dx = a.x - b.x, dy = a.y - b.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 0.5; }
      if (d2 > 78400) continue;
      const f = (420 * alpha) / d2;
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
  }
  // springs along relationships
  for (const e of S.edges) {
    const dx = e.t.x - e.s.x, dy = e.t.y - e.s.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const L = 46 + e.s.r + e.t.r;
    const k = ((d - L) / d) * 0.07 * alpha;
    e.s.vx += dx * k; e.s.vy += dy * k; e.t.vx -= dx * k; e.t.vy -= dy * k;
  }
  // gravity to the centre, then move
  for (const a of ns) {
    const g = (a.deg ? 0.014 : 0.05) * alpha; // loose nodes are pulled in harder so the layout stays compact
    a.vx -= a.x * g; a.vy -= a.y * g;
    if (a.fx != null && a.fy != null) { a.x = a.fx; a.y = a.fy; a.vx = 0; a.vy = 0; continue; }
    a.vx *= 0.6; a.vy *= 0.6;
    a.x += Math.max(-30, Math.min(30, a.vx)); a.y += Math.max(-30, Math.min(30, a.vy));
  }
}

const short = (t: string, n = 18) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
function fmt(v: unknown): string {
  if (Array.isArray(v)) return v.length > 6 ? `[${v.length} values]` : v.join(", ");
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "object" && v) return JSON.stringify(v);
  return String(v);
}

// ------------------------------------------------------------ Cypher console
const PRESETS: [string, string][] = [
  ["Who wants grouper?", "MATCH (c:Customer)-[w:WANTS]->(s:Species {key: 'grouper'})\nRETURN c.name AS customer, w.max_price AS max_price, w.any_price AS any_price, w.qty_kg AS kg\nORDER BY max_price DESC"],
  ["Every pack's story", "MATCH (p:Pack)-[:CUT_FROM]->(c:Catch)<-[:LANDED]-(b:Boat)<-[:OWNS]-(f:Fisherman), (p)-[:FOR]->(cu:Customer), (c)-[:OF_SPECIES]->(s:Species)\nRETURN p.id AS pack, cu.name AS customer, s.english AS fish, f.name AS fisherman, b.name AS boat, c.freshness AS freshness, p.status AS status"],
  ["Certified trips", "MATCH (b:Boat)-[:MADE]->(t:Trip)\nOPTIONAL MATCH (c:Catch)-[:FROM_TRIP]->(t)\nRETURN b.name AS boat, t.status AS status, t.hours AS hours_at_sea, t.max_km AS km_out, t.certified AS certified, t.outcome AS outcome, c.id AS catch"],
  ["Open orders", "MATCH (cu:Customer)-[b:BID]->(c:Catch {status: 'offered'})-[:OF_SPECIES]->(s:Species)\nRETURN cu.name AS customer, s.english AS fish, b.qty_kg AS kg, b.max_price AS up_to, b.any_price AS any_price, b.auto AS from_preferences"],
  ["Paid to boats", "MATCH (po:Payout)-[:PAID_TO]->(f:Fisherman)\nRETURN f.name AS fisherman, count(po) AS payouts, sum(po.amount) AS total, sum(po.bonus) AS auction_bonus\nORDER BY total DESC"],
  ["Count everything", "MATCH (n) RETURN labels(n)[0] AS label, count(n) AS count ORDER BY count DESC"],
];

function Console() {
  const [text, setText] = useState(PRESETS[0][1]);
  const [res, setRes] = useState<{ columns: string[]; rows: Row[]; ms: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = (qtext = text) => {
    try {
      const t0 = performance.now();
      const r = qRead(qtext);
      setRes({ ...r, ms: performance.now() - t0 }); setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setRes(null); }
  };
  useEffect(() => { run(PRESETS[0][1]); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className={`card ink-card ${s.console}`}>
      <div className="card-head">
        <TerminalSquare size={17} /><h3 className="h3">Cypher console</h3>
        <span className="badge outline" style={{ color: "var(--on-blue-muted)", boxShadow: "inset 0 0 0 1.2px rgba(242,239,230,.25)" }}>read-only</span>
        <span className="end tiny" style={{ color: "var(--on-blue-muted)" }}>Ctrl + Enter to run</span>
      </div>
      <div className={s.presets}>
        {PRESETS.map(([n, qq]) => <button key={n} type="button" onClick={() => { setText(qq); run(qq); }}>{n}</button>)}
      </div>
      <div className={s.qRow}>
        <textarea className={s.qbox} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} rows={4} aria-label="Cypher query" data-lenis-prevent
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } }} />
        <button className="btn light" onClick={() => run()}><Play size={16} /> Run</button>
      </div>
      {err && <p className={s.qErr}>{err}</p>}
      {res && (
        <>
          <p className="tiny mono" style={{ color: "var(--on-blue-muted)", margin: "12px 0 8px" }}>{res.rows.length} rows · {res.ms.toFixed(1)} ms{res.rows.length > 50 ? " · showing the first 50" : ""}</p>
          <div className={s.qOut} data-lenis-prevent>
            <table className={s.qTbl}>
              <thead><tr>{res.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {res.rows.slice(0, 50).map((r, i) => <tr key={i}>{res.columns.map((c) => <td key={c}>{cell(r[c])}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object" && v && "kind" in (v as Row)) {
    const o = v as Row;
    if (o.kind === "node") return `(${o.labels?.[0] ?? ""} ${o.properties?.name ?? o.properties?.id ?? o.properties?.english ?? ""})`;
    if (o.kind === "relationship") return `[${o.type}]`;
  }
  return fmt(v);
}
