"use client";
// The back of the shop: clean and pack the winning orders (a label printer
// prints each pack's QR label), dispatch and deliver, pay the boats (the payout
// slip prints with a SETTLED stamp), and recall a catch in one hop.

import { ArrowUpRight, Bike, Boxes, Check, HandCoins, PackageCheck, Printer as PrinterIcon, ShieldAlert, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Cypher, QR, Segmented } from "@/components/ui/bits";
import { FishPhoto } from "@/components/ui/FishArt";
import { Photo } from "@/components/ui/Media";
import { CountUp, Reveal } from "@/components/ui/motion";
import { Barcode, Printer, RDash, RRow, RRule } from "@/components/ui/Printer";
import { q, type Row } from "@/lib/db";
import { dateTime, kg, rupee, time } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import { SCENE } from "@/lib/media";
import { catches, deliver, dispatch, pack, payLabel, payoutQuote, RECALL, recall, refundAll, settle } from "@/lib/pipeline";
import { act, useQuery } from "@/lib/store";
import { CatchPicker, Empty, goTo, Head, traceHref, traceUrl, useSel } from "./common";
import s from "./op.module.css";

const packs = () => q(`MATCH (p:Pack)-[:FOR]->(cu:Customer), (p)-[:CUT_FROM]->(c:Catch)<-[:LANDED]-(b:Boat), (c)-[:OF_SPECIES]->(sp:Species), (c)-[:AT]->(k:Kuppam)
RETURN p.id AS id, p.order_id AS order, p.qty_kg AS qty, p.price_per_kg AS price, p.amount AS amount, p.status AS status, p.paid AS paid, p.pay_method AS method,
       p.confirmed AS confirmed, p.refunded AS refunded, p.packed_at AS packedAt, p.dispatched_at AS outAt, p.delivered_at AS deliveredAt,
       cu.name AS customer, cu.area AS area, c.id AS catchId, c.freshness AS fr, b.name AS boat, k.name AS kuppam, sp.english AS species, sp.key AS skey, sp.script AS script
ORDER BY p.packed_at DESC, cu.name`);

const payouts = () => q(`MATCH (po:Payout)-[:PAID_TO]->(f:Fisherman)-[:OWNS]->(b:Boat), (po)-[:FOR_CATCH]->(c:Catch)-[:OF_SPECIES]->(sp:Species)
RETURN po.id AS id, po.amount AS amount, po.base_amount AS base, po.bonus AS bonus, po.rate AS rate, po.raw_kg AS raw, po.ref AS ref, po.at AS at,
       f.name AS fisherman, f.phone AS phone, b.name AS boat, sp.english AS species, sp.key AS skey, c.id AS catchId
ORDER BY po.at DESC`);

// ================================================================ packing
type Filter = "all" | "packed" | "out_for_delivery" | "delivered";
export function Packing() {
  const cs = useQuery(catches) ?? [];
  const toPack = cs.filter((c) => c.status === "allocated");
  const all = useQuery(packs) ?? [];
  const [filter, setFilter] = useState<Filter>("all");
  const [label, setLabel] = useState<string | null>(null);
  const [sel] = useSel();
  const list = all.filter((p) => filter === "all" || p.status === filter);
  const shown = all.find((p) => p.id === label) ?? all.find((p) => p.catchId === sel) ?? all[0];

  const doPack = (c: Row) => {
    const made = act(() => pack(c.id), `${c.species}: cleaned, boned and packed`);
    if (made?.length) setLabel(made[0].pack_id);
  };

  return (
    <>
      <Head n="03" eyebrow="Clean, pack, deliver" title={<>The <span className="serif" style={{ textTransform: "none" }}>packing</span> table</>}
        sub="Winning orders are cut boneless at the Neelankarai unit, packed and labelled. Each label carries a QR that tells the whole journey of that pack." />

      {toPack.length > 0 && (
        <Reveal className={s.toPack}>
          {toPack.map((c) => <ToPack key={c.id} c={c} onPack={() => doPack(c)} />)}
        </Reveal>
      )}

      <div className={s.split}>
        <section className="card">
          <div className="card-head">
            <Boxes size={17} /><h3 className="h3">Packs</h3><span className="badge outline">{all.length}</span>
            <div className="end">
              <Segmented<Filter> size="sm" value={filter} onChange={setFilter} options={[
                { value: "all", label: "All" }, { value: "packed", label: "Packed" }, { value: "out_for_delivery", label: "On the way" }, { value: "delivered", label: "Delivered" },
              ]} />
            </div>
          </div>
          {list.length === 0 ? <p className="small muted">Nothing here.</p> : (
            <ul className={s.packs}>
              {list.map((p) => <PackRow key={p.id} p={p} on={shown?.id === p.id} onLabel={() => setLabel(p.id)} />)}
            </ul>
          )}
        </section>
        <aside className="sticky">
          {shown ? <PackLabel key={shown.id} p={shown} /> : <p className="small muted">Labels print here.</p>}
        </aside>
      </div>
    </>
  );
}

function ToPack({ c, onPack }: { c: Row; onPack: () => void }) {
  const won = useQuery(() => q("MATCH (cu:Customer)-[w:WON]->(:Catch {id: $c}) RETURN cu.name AS name, w.qty_kg AS qty, w.price_per_kg AS price ORDER BY w.rank", { c: c.id }), [c.id]) ?? [];
  return (
    <article className={`card ${s.tp}`} data-r>
      <FishPhoto skey={c.skey} alt={c.species} className={s.tpImg} />
      <div className={s.tpBody}>
        <div className="row spread"><span className="badge ink">Allocated</span><span className="tiny mono muted">{c.id}</span></div>
        <h3 className={s.sumName}>{c.species}</h3>
        <p className="small muted">{kg(c.fillet)} boneless · {c.boat} · cleared at {rupee(c.clearing)}/kg</p>
        <div className={s.tpWin}>{won.map((w, i) => <span key={i} className="chip">{w.name} · {kg(w.qty)}</span>)}</div>
      </div>
      <button className="btn dark lg" onClick={onPack}><PackageCheck size={18} /> Clean & pack {won.length} orders</button>
    </article>
  );
}

const STEPS = [["packed", "Packed"], ["out_for_delivery", "On the way"], ["delivered", "Delivered"]] as const;
function PackRow({ p, on, onLabel }: { p: Row; on: boolean; onLabel: () => void }) {
  const at = STEPS.findIndex(([k]) => k === p.status);
  const pay = p.refunded ? <span className="badge bad">Refunded</span>
    : p.paid ? <span className="badge fresh">Paid · {payLabel(p.method)}</span>
    : p.method === "cod" ? <span className="badge amber">Cash on delivery</span>
    : <span className="badge outline">Awaiting payment</span>;
  return (
    <li className={`${s.packRow} ${on ? s.packOn : ""}`}>
      <button type="button" className={s.packMain} onClick={onLabel} aria-label={`Show the label for ${p.customer}'s pack`}>
        <FishPhoto skey={p.skey} alt="" className={s.packImg} />
        <span className={s.packText}>
          <b>{p.customer} <span className="muted small">· {p.area}</span></b>
          <span className="small muted">{p.species} · {kg(p.qty)} · {rupee(p.amount)}</span>
          <span className="tiny mono muted">{p.order} · {p.id}</span>
        </span>
      </button>
      <div className={s.packSide}>
        {pay}
        <div className={s.steps} aria-label={`Status: ${p.status}`}>
          {STEPS.map(([k, l], i) => <span key={k} className={`${s.step} ${i <= at ? s.stepOn : ""}`}><i />{l}</span>)}
        </div>
        <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
          {p.status === "packed" && !p.refunded && <button className="btn sm dark" onClick={() => act(() => dispatch(p.id), `${p.customer}'s pack is out with Porter`)}><Bike size={14} /> Dispatch</button>}
          {p.status === "out_for_delivery" && <button className="btn sm fresh" onClick={() => act(() => deliver(p.id), `Delivered to ${p.customer}`)}><Truck size={14} /> Mark delivered</button>}
          {p.status === "delivered" && <span className="small ok"><Check size={14} /> {time(p.deliveredAt)}</span>}
          <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={onLabel} aria-label="Print the label"><PrinterIcon size={15} /></button>
        </div>
      </div>
    </li>
  );
}

function PackLabel({ p }: { p: Row }) {
  const url = traceUrl(p.id);
  return (
    <Printer stamp={{ text: p.refunded ? "Refunded" : "Packed", sub: time(p.packedAt), tone: p.refunded ? "bad" : "blue" }} brand="WTF·LABEL" copyText={p.order} copyLabel="Copy order" width={360} duration={2.1}
      status={{ print: { t: "Printing the label…" }, done: { t: "Label ready", s: "Stick it on the pack. The QR opens its journey." } }}>
      <div className={s.lbl}>
        <div className="row spread"><b className="mono">WHATTHEFISH</b><span className="mono">{p.order}</span></div>
        <RRule />
        <p className={s.lblName}>{p.species}</p>
        <p style={{ margin: "-2px 0 6px" }}>Boneless</p>
        <RRow l="For" r={`${p.customer}, ${p.area}`} strong />
        <RRow l="Weight" r={kg(p.qty)} />
        <RRow l="Price" r={`${rupee(p.price)}/kg`} />
        <RRow l="Amount" r={rupee(p.amount)} strong />
        <RDash />
        <RRow l="Boat" r={p.boat} />
        <RRow l="Landed at" r={p.kuppam} />
        <RRow l="Freshness" r={p.fr ?? "—"} accent />
        <RRow l="Catch" r={p.catchId} dim />
        <RDash />
        <div className={s.lblQr}>
          <QR text={url} className={s.qr} title={`Journey of ${p.id}`} />
          <div>
            <p className="tiny mono" style={{ margin: 0 }}>SCAN FOR THE JOURNEY</p>
            <p className="tiny" style={{ margin: "4px 0 0", opacity: 0.75 }}>Boat, trip, freshness score and the hands that cleaned it.</p>
            <a className="link" href={traceHref(p.id)} target="_blank" rel="noreferrer" style={{ fontSize: 12, marginTop: 6 }}>Open <ArrowUpRight size={12} /></a>
          </div>
        </div>
        <Barcode seed={p.id} />
        <p className="tiny mono center" style={{ margin: "2px 0 0" }}>{p.id}</p>
      </div>
    </Printer>
  );
}

// ================================================================ payouts
export function Payouts() {
  const cs = useQuery(catches) ?? [];
  const due = cs.filter((c) => (c.status === "packed" || c.status === "recalled") && !c.settled);
  const hist = useQuery(payouts) ?? [];
  const [slip, setSlip] = useState<string | null>(null);
  const shown = hist.find((h) => h.id === slip) ?? hist[0];
  const total = hist.reduce((a, h) => a + (h.amount || 0), 0);
  const bonus = hist.reduce((a, h) => a + (h.bonus || 0), 0);
  const kgs = hist.reduce((a, h) => a + (h.raw || 0), 0);

  return (
    <>
      <Head n="04" eyebrow="Pay the boats" title={<>Paid the <span className="serif" style={{ textTransform: "none" }}>same day</span></>}
        sub="Boats are paid a fixed rate for every whole kilo they land, plus half of whatever the auction made above the base price. The rest of the margin runs the cleaning unit and delivery." />
      <div className={s.payKpis}>
        <div><span className={s.payNum}><CountUp value={total} format={(n) => rupee(n)} /></span><span className={s.kpiLabelDark}>Paid to boats</span></div>
        <div><span className={s.payNum}><CountUp value={bonus} format={(n) => rupee(n)} /></span><span className={s.kpiLabelDark}>Auction bonus shared</span></div>
        <div><span className={s.payNum}><CountUp value={kgs} format={(n) => Math.round(n) + " kg"} /></span><span className={s.kpiLabelDark}>Whole fish bought</span></div>
        <div><span className={s.payNum}><CountUp value={due.length} /></span><span className={s.kpiLabelDark}>Waiting to be paid</span></div>
      </div>

      <div className={s.split}>
        <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
          {due.length === 0 && <Empty title="Every boat is paid" photo={SCENE.catamaran}>When a catch is packed, its boat shows up here to be paid.</Empty>}
          {due.map((c) => <Due key={c.id} c={c} onPaid={setSlip} />)}
          <section className="card">
            <div className="card-head"><HandCoins size={17} /><h3 className="h3">Payout history</h3></div>
            <div className="scroll-x">
              <table className="tbl">
                <thead><tr><th>When</th><th>Boat</th><th>Catch</th><th>Base</th><th>Bonus</th><th>Paid</th><th /></tr></thead>
                <tbody>
                  {hist.map((h) => (
                    <tr key={h.id} className={shown?.id === h.id ? s.trOn : ""}>
                      <td className="muted">{dateTime(h.at)}</td>
                      <td><b>{h.boat}</b><div className="tiny muted">{h.fisherman}</div></td>
                      <td>{h.species}<div className="tiny muted mono">{kg(h.raw)} × {rupee(h.rate)}</div></td>
                      <td className="num">{rupee(h.base)}</td>
                      <td className="num">{rupee(h.bonus)}</td>
                      <td className="num"><b>{rupee(h.amount)}</b></td>
                      <td><button className="link" onClick={() => setSlip(h.id)}>Slip</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="sticky">{shown && <Slip key={shown.id} h={shown} />}</aside>
      </div>
    </>
  );
}

function Due({ c, onPaid }: { c: Row; onPaid: (id: string) => void }) {
  const qt = useQuery(() => payoutQuote(c.id), [c.id]);
  if (!qt) return null;
  const pay = () => { const id = act(() => settle(c.id), `${qt.fisherman} was paid ${rupee(qt.amount)} by UPI`); if (id) onPaid(id); };
  return (
    <article className={`card ${s.due}`}>
      <FishPhoto skey={c.skey} alt={c.species} className={s.dueImg} />
      <div className={s.dueBody}>
        <div className="row spread"><span className="badge amber">Waiting to be paid</span><span className="tiny mono muted">{c.id}</span></div>
        <h3 className={s.sumName}>{qt.boat} <span className="muted" style={{ fontFamily: "var(--sans)", fontSize: 15, textTransform: "none" }}>· {qt.fisherman}, {qt.kuppam}</span></h3>
        <div className={s.calc}>
          <div><span>{kg(qt.raw)} whole {qt.species.toLowerCase()} × {rupee(qt.rate)}/kg boat rate</span><b>{rupee(qt.baseAmount)}</b></div>
          <div><span>Auction surplus {rupee(qt.surplus)} × 50% share</span><b>+ {rupee(qt.bonus)}</b></div>
          <div className={s.calcTotal}><span>To {qt.fisherman}</span><b>{rupee(qt.amount)}</b></div>
        </div>
        <button className="btn fresh" onClick={pay}><HandCoins size={16} /> Pay {qt.fisherman} {rupee(qt.amount)} by UPI</button>
      </div>
    </article>
  );
}

function Slip({ h }: { h: Row }) {
  return (
    <Printer stamp={{ text: "Settled", sub: time(h.at), tone: "fresh" }} brand="WTF·PAYOUT" copyText={h.ref} copyLabel="Copy UPI ref" width={360}
      status={{ print: { t: "Printing the payout slip…" }, done: { t: "Paid", s: "The money is in the boat's UPI account." } }}>
      <div className={s.lbl}>
        <div className="row spread"><b className="mono">PAYOUT SLIP</b><span className="mono">{dateTime(h.at)}</span></div>
        <RRule />
        <p className={s.lblName}>{h.boat}</p>
        <p className="small" style={{ margin: "-2px 0 8px" }}>{h.fisherman} · {h.phone}</p>
        <RRow l="Catch" r={`${h.species} · ${h.catchId}`} dim />
        <RRow l={`${kg(h.raw)} × ${rupee(h.rate)}`} r={rupee(h.base)} />
        <RRow l="Auction bonus (50%)" r={rupee(h.bonus)} />
        <RDash />
        <RRow l="Paid" r={rupee(h.amount)} strong />
        <RRow l="Method" r="UPI · instant" />
        <RRow l="Reference" r={h.ref} dim />
        <RDash />
        <Barcode seed={h.id} />
        <p className="tiny mono center" style={{ margin: "2px 0 0" }}>{h.id}</p>
      </div>
    </Printer>
  );
}

// ================================================================ recall
export function Recall() {
  const cs = useQuery(catches) ?? [];
  const list = cs.filter((c) => c.status === "packed" || c.status === "recalled");
  const [sel, setSel] = useSel();
  const cur = list.find((c) => c.id === sel) ?? list[0];
  const rows = useQuery(() => (cur ? recall(cur.id) : []), [cur?.id]) ?? [];
  const [confirm, setConfirm] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const done = cur?.status === "recalled";
  const total = rows.reduce((a, r) => a + (r.amount || 0), 0);
  const prev = useRef<string>("");

  // stamps slam onto the rows when a recall goes through
  useEffect(() => {
    const sig = rows.map((r) => (r.refunded ? 1 : 0)).join("");
    const was = prev.current;
    prev.current = (cur?.id ?? "") + sig;
    if (!box.current || reduced() || !was.startsWith(cur?.id ?? "#") || was === prev.current) return;
    gsap.fromTo(box.current.querySelectorAll("[data-stamp]"), { scale: 2.6, rotation: -30, opacity: 0 }, { scale: 1, rotation: -10, opacity: 1, duration: 0.45, stagger: 0.12, ease: "back.out(2.4)" });
    gsap.fromTo(box.current.querySelectorAll("[data-row]"), { x: 0 }, { keyframes: { x: [0, -5, 5, -2, 0] }, duration: 0.35, stagger: 0.12 });
  }, [rows, cur?.id]);
  useEffect(() => { setConfirm(false); }, [cur?.id]);

  if (!cur) return (
    <>
      <Head n="05" eyebrow="Recall" title="One hop" />
      <Empty title="Nothing to recall" photo={SCENE.harbour}>Once a catch has been packed it can be recalled here.</Empty>
    </>
  );

  const go = () => {
    act(() => refundAll(cur.id), `Recalled the ${cur.species}: ${rows.length} customers refunded ${rupee(total)}`);
    setConfirm(false);
  };

  return (
    <>
      <Head n="05" eyebrow="Recall and refund" title={<>One <span className="serif" style={{ textTransform: "none" }}>hop</span> to every plate</>}
        sub="If a catch is ever in doubt, the graph goes from that catch to every pack and every customer in a single step. Everyone is refunded and told on their own channels." />
      <CatchPicker items={list} value={cur.id} onChange={setSel} />
      <div className={s.split}>
        <section className={`card ${s.recall}`} ref={box}>
          <div className="card-head">
            <ShieldAlert size={17} /><h3 className="h3">{cur.species} from {cur.boat}</h3>
            {done ? <span className="badge bad">Recalled</span> : <span className="badge outline">{rows.length} packs</span>}
          </div>
          <Hop c={cur} rows={rows} />
          <ul className={s.recallRows}>
            {rows.map((r) => (
              <li key={r.pack_id} data-row className={r.refunded ? s.refunded : ""}>
                <span className="avatar bone" aria-hidden>{String(r.customer).slice(0, 1)}</span>
                <div className="grow">
                  <b>{r.customer}</b>
                  <p className="tiny muted mono">{r.pack_id} · {kg(r.qty_kg)} · {rupee(r.amount)}</p>
                </div>
                <div className={s.chans}>{(r.channels || []).map((ch: string) => <span key={ch} className="chip">{ch}</span>)}</div>
                {r.refunded && <span data-stamp className={s.rStamp}>Refunded<small>{rupee(r.amount)}</small></span>}
              </li>
            ))}
          </ul>
          {!done && (
            confirm ? (
              <div className={s.confirm}>
                <p className="small"><b>Recall {rows.length} packs and refund {rupee(total)}?</b> Customers are told on WhatsApp, SMS and a call.</p>
                <div className="row">
                  <button className="btn danger" onClick={go}><ShieldAlert size={16} /> Yes, recall now</button>
                  <button className="btn ghost sm" onClick={() => setConfirm(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button className="btn danger lg" style={{ marginTop: 18 }} onClick={() => setConfirm(true)} disabled={!rows.length}><ShieldAlert size={18} /> Recall & refund everyone</button>
            )
          )}
          {done && <button className="link" style={{ marginTop: 16 }} onClick={() => goTo("payouts")}>The boat's payout stands: recalls are covered by the margin <ArrowUpRight size={14} /></button>}
        </section>
        <aside className="stack sticky" style={{ "--gap": "16px" } as React.CSSProperties}>
          <div className="card ink-card">
            <p className="eyebrow plain" style={{ color: "var(--on-blue-muted)" }}>The whole recall is one query</p>
            <p className="small" style={{ marginTop: 10, opacity: 0.85 }}>A catch node, its packs, their customers. No joins across spreadsheets, no phone tree.</p>
            <Cypher query={RECALL} label="Show the one-hop query" dark />
          </div>
          <div className={s.recallPhoto}>
            <Photo src={SCENE.salesman} alt="Fish salesman at Royapuram harbour" className={s.recallImg} position="50% 30%" />
            <span>Royapuram harbour, Chennai</span>
          </div>
        </aside>
      </div>
    </>
  );
}

/** The hop drawn: catch on the left, a line to every customer. */
function Hop({ c, rows }: { c: Row; rows: Row[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const n = Math.max(rows.length, 1);
  const H = Math.max(120, n * 34);
  useEffect(() => {
    if (reduced() || !ref.current) return;
    // a left-to-right wipe: drawSVG can't measure non-scaling strokes
    gsap.fromTo(ref.current, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 1.1, ease: "expo.out" });
  }, [c.id, rows.length]);
  return (
    <div className={s.hop}>
      <div className={s.hopCatch}>
        <FishPhoto skey={c.skey} alt="" className={s.hopImg} />
        <span className="tiny mono">{c.id}</span>
      </div>
      <svg ref={ref} viewBox={`0 0 200 ${H}`} preserveAspectRatio="none" className={s.hopSvg} aria-hidden>
        {rows.map((r, i) => {
          const y = ((i + 0.5) / n) * H;
          return <path key={r.pack_id} d={`M0 ${H / 2} C 100 ${H / 2}, 100 ${y}, 200 ${y}`} fill="none" stroke={r.refunded ? "var(--bad)" : "var(--blue)"} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      <div className={s.hopList} style={{ height: H }}>
        {rows.map((r) => <span key={r.pack_id} className={r.refunded ? s.hopOff : ""}>{r.customer}</span>)}
      </div>
    </div>
  );
}
