"use client";
// Orders: who was told about each open catch and on which channel, every bid,
// a what-if desk that re-runs the allocation as you change the supply, and the
// button that closes orders and runs the fair, uniform-price auction.

import { ArrowUpRight, BellRing, Clock3, Gavel, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Cypher, FreshRing, NotifyTrail } from "@/components/ui/bits";
import { FishPhoto } from "@/components/ui/FishArt";
import { CountUp, Reveal } from "@/components/ui/motion";
import { q, type Row } from "@/lib/db";
import { kg, rupee } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import { SCENE } from "@/lib/media";
import { advanceNotify, allocate, BIDS, bidsFor, catches, catchInfo, computeAllocation, computeYield, trail, type Allocation } from "@/lib/pipeline";
import { act, useQuery } from "@/lib/store";
import { CatchPicker, Empty, goTo, Head, useSel } from "./common";
import s from "./op.module.css";

export function Orders() {
  const cs = useQuery(catches) ?? [];
  const list = cs.filter((c) => ["offered", "allocated", "packed", "recalled"].includes(c.status));
  const [sel, setSel] = useSel();
  const cur = list.find((c) => c.id === sel) ?? list.find((c) => c.status === "offered") ?? list[0];

  return (
    <>
      <Head n="02" eyebrow="Orders and the auction" title={<>Close the <span className="serif" style={{ textTransform: "none" }}>orders</span></>}
        sub="Customers are told in their own channel order, 10 minutes apart, until they open the app. When orders close, the boneless supply is shared out: a fixed price if there's enough, a fair auction if there isn't." />
      {!cur ? (
        <Empty title="No catch is open" photo={SCENE.vendors}>When a boat posts a catch in the fisherman app it opens for orders here, and customers start getting notified.</Empty>
      ) : (
        <>
          <CatchPicker items={list} value={cur.id} onChange={setSel} />
          {cur.status === "offered" ? <OpenCatch key={cur.id} c={cur} /> : <Closed key={cur.id} c={cur} />}
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------ an open catch
function OpenCatch({ c }: { c: Row }) {
  const info = useQuery(() => catchInfo(c.id), [c.id]);
  const bids = useQuery(() => bidsFor(c.id), [c.id]) ?? [];
  const told = useQuery(() => q(`MATCH (:Catch {id: $c})-[o:OFFERED_TO]->(cu:Customer) RETURN cu.id AS id, cu.name AS name, cu.area AS area, o.reason AS reason ORDER BY cu.name`, { c: c.id })
    .map((r): Row => ({ ...r, trail: trail(c.id, r.id) })), [c.id]) ?? [];
  const estimate = info ? Math.round(c.raw * (1 - info.wastage) * 100) / 100 : 0;
  const fillet = c.fillet ?? estimate;
  const base = c.base as number;
  const [supply, setSupply] = useState<number>(fillet);
  useEffect(() => { setSupply(fillet); }, [fillet]);
  const alloc = useMemo(() => computeAllocation(bids, supply, base), [bids, supply, base]);
  const demand = Math.round(bids.reduce((a, b) => a + b.qty_kg, 0) * 100) / 100;
  const pending = told.filter((t) => t.trail.some((x: Row) => x.status === "scheduled")).length;

  const close = () => act(() => {
    if (c.fillet == null) computeYield(c.id);
    const a = allocate(c.id);
    return a;
  }, `Orders closed on the ${c.species}`);

  return (
    <div className={s.split}>
      <div className="stack" style={{ "--gap": "20px" } as React.CSSProperties}>
        {/* summary */}
        <section className={`card ${s.sum}`}>
          <FishPhoto skey={c.skey} alt={c.species} className={s.sumImg} />
          <div className={s.sumBody}>
            <div className="row spread">
              <span className="badge blue dot pulse">Open for orders</span>
              <span className="tiny mono muted">{c.id}</span>
            </div>
            <h2 className={s.sumName}>{c.species}</h2>
            <p className="small muted">{c.boat} · {c.fisherman}, {c.kuppam}</p>
            <div className={s.sumNums}>
              <div><b className="num">{kg(c.raw)}</b><span>whole</span></div>
              <div><b className="num">{kg(fillet)}</b><span>boneless{c.fillet == null ? " (est.)" : ""}</span></div>
              <div><b className="num">{kg(demand)}</b><span>ordered</span></div>
              <div><b className="num">{rupee(base)}</b><span>base / kg</span></div>
            </div>
          </div>
          {c.fr != null && <div className={s.sumRing}><FreshRing score={c.fr} size={104} stroke={8} /></div>}
        </section>

        {/* notifications */}
        <section className="card">
          <div className="card-head">
            <BellRing size={17} /><h3 className="h3">Who was told</h3>
            <span className="badge outline">{told.length} customers</span>
            <div className="end row">
              {pending > 0 && <span className="tiny muted">{pending} still waiting to open the app</span>}
              <button className="btn sm dark" disabled={!pending} onClick={() => act(() => advanceNotify(c.id), "Ten minutes later: the next channel went out")}>
                <Clock3 size={15} /> +10 minutes
              </button>
            </div>
          </div>
          <ul className={s.told}>
            {told.map((t) => (
              <li key={t.id}>
                <span className="avatar bone" aria-hidden>{String(t.name).slice(0, 1)}</span>
                <div className={s.toldText}>
                  <b>{t.name}</b> <span className="muted small">· {t.area}</span>
                  <p className="tiny muted">{t.reason}</p>
                </div>
                <NotifyTrail rows={t.trail as { ch: string; status: string; due: string }[]} />
              </li>
            ))}
          </ul>
        </section>

        {/* bids */}
        <section className="card">
          <div className="card-head"><Gavel size={17} /><h3 className="h3">Bids</h3><span className="badge outline">{bids.length}</span><span className="end tiny muted">Saved preferences bid for customers automatically</span></div>
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>Customer</th><th>Wants</th><th>Pays up to</th><th>Customer since</th></tr></thead>
              <tbody>
                {bids.map((b) => (
                  <tr key={b.id}>
                    <td><b>{b.name}</b></td>
                    <td className="num">{kg(b.qty_kg)}</td>
                    <td>{b.any_price ? <span className="badge ink">Any price</span> : b.pack_price ? <span className="num">{rupee(b.pack_price)} pack</span> : <span className="num">{rupee(b.max_price)}/kg</span>}</td>
                    <td className="muted">{b.since ? String(b.since).slice(0, 10) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Cypher query={BIDS} label="The query behind this table" />
        </section>
      </div>

      {/* the auction desk */}
      <aside className="sticky">
        <section className={`card ink-card ${s.desk}`}>
          <div className="row spread">
            <p className="eyebrow plain" style={{ color: "var(--on-blue-muted)" }}><Sparkles size={13} /> What-if desk</p>
            <span className={`badge ${alloc.mode === "auction" ? "blue" : "fresh"}`}>{alloc.mode === "auction" ? "Auction" : alloc.mode === "fixed" ? "Fixed price" : "No orders"}</span>
          </div>
          <div className={s.supply}>
            <div className="row spread">
              <span className="label" style={{ color: "var(--on-blue-muted)" }}>Boneless supply</span>
              <b className={s.supplyNum}>{kg(supply)}</b>
            </div>
            <input type="range" className={s.range} min={0.5} max={Math.max(1, c.raw)} step={0.1} value={supply} onChange={(e) => setSupply(Number(e.target.value))} aria-label="Boneless supply for the what-if" />
            <p className="tiny" style={{ color: "var(--on-blue-muted)" }}>Drag to see how the result changes. Closing uses the real yield ({kg(fillet)}).</p>
          </div>
          <AuctionBars alloc={alloc} dark />
          <p className={s.rule}>{alloc.rule}</p>
          <button className="btn light lg block" onClick={close} disabled={!bids.length}><Gavel size={18} /> Close orders and allocate</button>
        </section>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------ a closed catch: the result
function Closed({ c }: { c: Row }) {
  const bids = useQuery(() => bidsFor(c.id), [c.id]) ?? [];
  const alloc = useMemo(() => computeAllocation(bids, c.fillet ?? 0, c.base), [bids, c.fillet, c.base]);
  const big = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced() || !big.current) return;
    gsap.fromTo(big.current.querySelectorAll("[data-pop]"), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.08, ease: "expo.out" });
  }, [c.id]);
  return (
    <div className={s.split}>
      <section className={`card ${s.result}`} ref={big}>
        <div className="row spread" data-pop>
          <span className={`badge ${alloc.mode === "auction" ? "blue" : "fresh"}`}>{alloc.mode === "auction" ? "Auction cleared" : "Fixed price"}</span>
          <span className="tiny mono muted">{c.id}</span>
        </div>
        <div className={s.resultTop} data-pop>
          <FishPhoto skey={c.skey} alt={c.species} className={s.resultImg} />
          <div>
            <p className="eyebrow plain">{c.species} · {c.boat}</p>
            <p className={s.price}><CountUp value={alloc.price} format={(n) => rupee(n)} /><small>/kg</small></p>
            <p className="small muted">{alloc.mode === "auction" ? "One clearing price for every winner" : "Everyone pays the base price"} · {kg(alloc.supply)} boneless · {kg(alloc.demand)} ordered</p>
          </div>
        </div>
        <div data-pop><AuctionBars alloc={alloc} /></div>
        <p className="small" data-pop style={{ marginTop: 14 }}>{alloc.rule}</p>
        {c.status === "allocated" && (
          <div className="row" data-pop style={{ marginTop: 20 }}>
            <button className="btn dark" onClick={() => goTo("packing", c.id)}>Clean & pack these orders <ArrowUpRight size={16} /></button>
          </div>
        )}
      </section>
      <aside className="stack sticky" style={{ "--gap": "16px" } as React.CSSProperties}>
        <Reveal className="card">
          <p className="eyebrow" data-r>Winners</p>
          <ul className="list" style={{ marginTop: 12 }}>
            {alloc.winners.map((w) => (
              <li key={w.id} data-r>
                <span className="avatar" aria-hidden>{String(w.name).slice(0, 1)}</span>
                <div className="grow"><b>{w.name}</b><p className="tiny muted">{kg(w.qty_kg)} · limit {w.any_price ? "any price" : rupee(w.max_price) + "/kg"}</p></div>
                <div style={{ textAlign: "right" }}><b className="num">{rupee(w.total)}</b><p className="tiny muted">{rupee(w.price)}/kg</p></div>
              </li>
            ))}
          </ul>
        </Reveal>
        {alloc.losers.length > 0 && (
          <Reveal className="card">
            <p className="eyebrow" data-r>Waitlisted for the next catch</p>
            <ul className="list" style={{ marginTop: 12 }}>
              {alloc.losers.map((l) => (
                <li key={l.id} data-r>
                  <span className="avatar bone" aria-hidden>{String(l.name).slice(0, 1)}</span>
                  <div className="grow"><b>{l.name}</b><p className="tiny muted">wanted {kg(l.qty_kg)} up to {rupee(l.max_price)}/kg</p></div>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </aside>
    </div>
  );
}

// ------------------------------------------------------------ the bars
/** One bar per bidder: how far their limit reaches, the base price and the clearing price as lines. */
export function AuctionBars({ alloc, dark = false }: { alloc: Allocation; dark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const rows: Row[] = [...alloc.winners.map((w): Row => ({ ...w, win: true })), ...alloc.losers.map((l): Row => ({ ...l, win: false }))];
  const top = Math.max(alloc.base, alloc.price, ...rows.map((r) => (r.any_price ? 0 : r.max_price || 0))) * 1.12 || 1;
  const sig = rows.map((r) => r.id + (r.win ? 1 : 0)).join() + alloc.price;
  useEffect(() => {
    if (reduced() || !ref.current) return;
    const el = ref.current;
    gsap.fromTo(el.querySelectorAll("[data-fill]"), { scaleX: 0 }, { scaleX: 1, duration: 1, stagger: 0.06, ease: "expo.out", transformOrigin: "0 50%" });
    gsap.fromTo(el.querySelectorAll("[data-line]"), { scaleY: 0 }, { scaleY: 1, duration: 0.8, delay: 0.3, ease: "expo.out", transformOrigin: "50% 0" });
  }, [sig]);
  if (!rows.length) return <p className="small" style={{ opacity: 0.7, margin: "18px 0" }}>No bids yet.</p>;
  return (
    <div ref={ref} className={`${s.bars} ${dark ? s.barsDark : ""}`}>
      <div className={s.barLines} aria-hidden>
        <span data-line className={s.baseLine} style={{ left: `${(alloc.base / top) * 100}%` }}><em>base {rupee(alloc.base)}</em></span>
        {alloc.mode === "auction" && <span data-line className={s.clearLine} style={{ left: `${(alloc.price / top) * 100}%` }}><em>clears {rupee(alloc.price)}</em></span>}
      </div>
      {rows.map((r) => (
        <div key={r.id} className={s.barRow}>
          <span className={s.barName}>{r.name}<small>{kg(r.qty_kg)}</small></span>
          <span className={s.barTrack}>
            <span data-fill className={`${s.barFill} ${r.win ? s.barWin : s.barLose}`} style={{ width: `${((r.any_price ? top : r.max_price || 0) / top) * 100}%` }}>
              {r.any_price && <i>any price</i>}
            </span>
          </span>
          <span className={s.barPrice}>{r.win ? <><b>{rupee(r.price)}</b><small>pays</small></> : <small>waitlist</small>}</span>
        </div>
      ))}
    </div>
  );
}
