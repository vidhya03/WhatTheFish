"use client";
// The catch once it is posted, as the fisherman watches it sell:
//   - the market tag: photo under a scan HUD, yield, freshness, and a live demand
//     meter (orders against the boneless fillet, one segment per order);
//   - what he can expect to be paid right now (boat rate + half of any auction surplus);
//   - who was told, why, on which channels, and what each of them ordered;
//   - where the fish is in its journey, with the time each step happened.

import { BellRing, Check, Clock, Gavel, MessageCircle, MessageSquare, Navigation, Phone, ScanLine, Smartphone, Wallet, X, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import { FishPhoto } from "@/components/ui/FishArt";
import { FreshRing } from "@/components/ui/bits";
import { FishTag } from "@/components/ui/cards";
import { Photo } from "@/components/ui/Media";
import { CountUp } from "@/components/ui/motion";
import { setTab } from "@/components/system/apps";
import { BONUS_SHARE, CHANNELS, GATE } from "@/lib/data";
import { nowMs, q, q1, type Row } from "@/lib/db";
import { ago, initials, kg, rupee, time } from "@/lib/format";
import { gsap, reduced, useGSAP } from "@/lib/gsap";
import { SCENE } from "@/lib/media";
import { bidsFor, catchInfo, closeTrip, computeAllocation } from "@/lib/pipeline";
import { act, useQuery, useTick } from "@/lib/store";
import { Stamp, uploaded } from "./parts";
import s from "./fisherman.module.css";

const FLOW = ["landed", "scanned", "offered", "allocated", "packed"] as const;
const CH_ICON: Record<string, LucideIcon> = { App: Smartphone, WhatsApp: MessageCircle, SMS: MessageSquare, "Phone call": Phone };

type Info = NonNullable<ReturnType<typeof catchInfo>>;

export function Posted({ tripId, catchId }: { tripId: string; catchId: string }) {
  const info = useQuery(() => catchInfo(catchId), [catchId]);
  if (!info) return null;
  return <PostedView tripId={tripId} catchId={catchId} info={info} />;
}

function PostedView({ tripId, catchId, info }: { tripId: string; catchId: string; info: Info }) {
  useTick(15000); // keeps "2 h ago" and the next-nudge countdown honest
  const root = useRef<HTMLDivElement>(null);
  const c = info.c.properties;
  const rejected = c.status === "rejected";
  const unsold = c.status === "unsold";

  // ---- who was told, and who ordered (a customer can also order without being told)
  const offered = useQuery(() => q(`MATCH (:Catch {id: $id})-[o:OFFERED_TO]->(cu:Customer) RETURN cu.id AS id, cu.name AS name, cu.area AS area, o.reason AS reason`, { id: catchId }), [catchId]) ?? [];
  const bids = useQuery(() => q(`MATCH (cu:Customer)-[b:BID]->(:Catch {id: $id}) RETURN cu.id AS id, cu.name AS name, cu.area AS area, b.qty_kg AS qty, b.max_price AS max, b.any_price AS anyp`, { id: catchId }), [catchId]) ?? [];
  const pings = useQuery(() => q(`MATCH (:Catch {id: $id})-[n:NOTIFY]->(cu:Customer) RETURN cu.id AS cu, n.channel AS ch, n.step AS step, n.status AS status, n.due_at AS due`, { id: catchId }), [catchId]) ?? [];
  const scanAt = useQuery(() => q1(`MATCH (:Catch {id: $id})-[:HAS_SCAN]->(sc:Scan) RETURN sc.at AS at`, { id: catchId })?.at as string | undefined, [catchId]);
  const payout = useQuery(() => q1(`MATCH (po:Payout)-[:FOR_CATCH]->(:Catch {id: $id}) RETURN po.amount AS amount, po.base_amount AS base, po.bonus AS bonus, po.ref AS ref, po.at AS at`, { id: catchId }), [catchId]);
  const alloc = useQuery(() => (rejected || c.fillet_kg == null ? null : computeAllocation(bidsFor(catchId), c.fillet_kg, info.base)), [catchId]);

  const people = new Map<string, Row>();
  for (const o of offered) people.set(o.id, { ...o });
  for (const b of bids) people.set(b.id, { ...(people.get(b.id) ?? { id: b.id, name: b.name, area: b.area, reason: "Found it in the app and ordered" }), qty: b.qty, max: b.max, anyp: b.anyp });
  const list = [...people.values()].sort((a, b) => (b.qty ?? 0) - (a.qty ?? 0) || String(a.name).localeCompare(String(b.name)));
  const pingsOf = (id: string) => pings.filter((p) => p.cu === id).sort((a, b) => a.step - b.step);

  const sentBy = CHANNELS.map((ch) => ({ ch, n: pings.filter((p) => p.ch === ch && p.status === "sent").length }));
  const nextPing = pings.filter((p) => p.status === "scheduled").sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];
  const nextIn = nextPing ? Math.max(0, Math.round((new Date(nextPing.due).getTime() - nowMs()) / 60000)) : null;

  // ---- demand against the boneless fillet
  const supply = Number(c.fillet_kg ?? 0);
  const demand = Math.round(bids.reduce((a, b) => a + Number(b.qty || 0), 0) * 100) / 100;
  const scale = Math.max(supply, demand, 0.01);
  const over = demand > supply + 1e-9;

  // ---- money: boat rate on the whole weight, plus half of everything customers pay above base
  const rate = Number(info.boatRate ?? 0);
  const baseAmt = payout?.base ?? Math.round(Number(c.raw_kg) * rate);
  const bonus = payout?.bonus ?? (alloc ? Math.round(alloc.winners.reduce((a, w) => a + Math.max(0, w.price - alloc.base) * w.qty_kg, 0) * BONUS_SHARE) : 0);
  const pay = payout?.amount ?? baseAmt + bonus;

  // ---- journey
  const at = Math.max(0, FLOW.indexOf(c.status as (typeof FLOW)[number]));
  const doneN = rejected ? 2 : unsold ? 3 : c.settled ? 6 : at + 1;
  const stopAt = rejected ? 2 : unsold ? 3 : -1;
  const steps = [
    { k: "Landed", d: `${kg(c.raw_kg)} at ${info.kuppam}`, t: c.landed_at },
    { k: "Scanned", d: `Freshness ${info.fr}${info.label ? ` · ${info.label}` : ""}`, t: scanAt },
    { k: "Open for orders", d: `${offered.length} customers told`, t: c.offered_at },
    { k: "Sold", d: c.clearing_price ? `${rupee(c.clearing_price)}/kg · ${c.price_mode}` : "When orders close", t: c.closed_at },
    { k: "Packed", d: "Cleaned, boneless, QR", t: c.packed_at },
    { k: "Paid", d: payout ? `${rupee(payout.amount)} by UPI` : "After packing", t: payout?.at },
  ];
  const pct = Math.round((Math.min(doneN, 6) / 6) * 100);
  const pic = uploaded.get(catchId);

  useGSAP(() => {
    if (reduced()) return;
    const q$ = (sel: string) => root.current!.querySelectorAll(sel);
    gsap.from(q$("[data-seg]"), { scaleX: 0, transformOrigin: "0 50%", duration: 1.1, stagger: 0.12, ease: "expo.out", delay: 0.45 });
    gsap.from(q$("[data-row]"), { y: 18, opacity: 0, duration: 0.8, stagger: 0.07, ease: "expo.out", delay: 0.35, clearProps: "transform,opacity" });
    gsap.from(q$("[data-step]"), { x: -14, opacity: 0, duration: 0.7, stagger: 0.08, ease: "expo.out", delay: 0.25, clearProps: "transform,opacity" });
    gsap.from(q$("[data-progress]"), { scaleX: 0, transformOrigin: "0 50%", duration: 1.4, ease: "expo.out", delay: 0.3 });
    gsap.from(q$("[data-hud]"), { opacity: 0, y: 8, duration: 0.6, stagger: 0.1, ease: "power3.out", delay: 0.6 });
  }, { scope: root });

  return (
    <div ref={root} className={s.postedGrid}>
      <div className={s.postedMain}>
        {/* ------------------------------------------------ the tag */}
        <FishTag tone={rejected ? "bad" : "blue"} className={`${s.postedTag} ${rejected ? "" : s.postedBlue}`}>
          <div className={s.postedTop}>
            <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
              <p className={s.tagEyebrow}>
                {!rejected && <i className={s.liveDot} aria-hidden />}
                {rejected ? "Rejected at the scan" : unsold ? "Orders closed · nobody ordered" : "Posted · live on WhatTheFish"} · {ago(c.landed_at)}
              </p>
              <h2 className={s.postedName}>{info.species}</h2>
            </div>
            {rejected ? <Stamp text="Rejected" sub={`Freshness ${info.fr}`} tone="bad" /> : <Stamp text="Posted" sub={`${offered.length} notified`} tone="ink" />}
          </div>

          <div className={s.postedBody}>
            <div className={s.postedPhoto}>
              {pic
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={pic} alt="Your catch" />
                : <FishPhoto skey={info.skey} alt={info.species} />}
              <span className={`${s.scanCorners} ${s.hudCorners}`} aria-hidden />
              <span className={s.hudTop} data-hud><ScanLine size={12} /> {info.mode === "ai" ? "AI scan" : "Scan"} · {catchId}</span>
              <span className={`${s.hudChip} ${rejected ? s.hudBad : ""}`} data-hud>{rejected ? <X size={12} strokeWidth={3} /> : <Check size={12} strokeWidth={3} />} {info.label ?? (rejected ? "Not fresh" : "Fresh")}</span>
            </div>
            <div className={s.postedFacts}>
              <div><span>Whole</span><b>{kg(c.raw_kg)}</b></div>
              <div><span>Boneless</span><b>{c.fillet_kg != null ? kg(c.fillet_kg) : "—"}</b></div>
              <div><span>Portions</span><b>{c.portions ?? "—"}</b></div>
              <div><span>{bids.length} {bids.length === 1 ? "order" : "orders"}</span><b>{kg(demand)}</b></div>
            </div>
            <div className={s.postedRing}><FreshRing score={info.fr ?? 0} size={112} light={!rejected} /></div>
          </div>

          {rejected ? (
            <p className="small">Below {GATE} the fish can&apos;t be sold on WhatTheFish. {(info.reasons ?? []).join(" · ")}.</p>
          ) : (
            <div className={s.demand}>
              <div className={s.demandHead}>
                <span>Orders against the boneless fillet</span>
                <b>{kg(demand)} <em>of {kg(supply)}</em></b>
              </div>
              <div className={s.demandBar} role="img" aria-label={`${kg(demand)} ordered of ${kg(supply)} boneless`}>
                {bids.length === 0 && <span className={s.demandEmpty}>Waiting for the first order</span>}
                {[...bids].sort((a, b) => (b.anyp ? 1 : 0) - (a.anyp ? 1 : 0) || (b.max || 0) - (a.max || 0)).map((b) => (
                  <span key={b.id} data-seg className={s.seg} style={{ width: `${(b.qty / scale) * 100}%` }} title={`${b.name} · ${kg(b.qty)}`} />
                ))}
                {over && <span className={s.supplyMark} style={{ left: `${(supply / scale) * 100}%` }}><i>fillet</i></span>}
              </div>
              <p className={s.demandNote}>
                {over
                  ? <><Gavel size={14} /><span>{kg(Math.round((demand - supply) * 100) / 100)} more asked for than you landed: it goes to auction{alloc ? <>, clearing at <b>{rupee(alloc.price)}/kg</b> right now</> : null}.</span></>
                  : bids.length
                    ? <><Check size={14} /><span>Room for {kg(Math.round((supply - demand) * 100) / 100)} more. Everyone pays the fixed {rupee(info.base)}/kg unless orders pass the fillet.</span></>
                    : <><Clock size={14} /><span>{offered.length} customers who asked for {String(info.species).toLowerCase()} were told first.</span></>}
              </p>
            </div>
          )}

          {!rejected && (
            <div className={s.reach}>
              {sentBy.map(({ ch, n }) => {
                const I = CH_ICON[ch];
                return <span key={ch} className={n ? s.reachOn : ""}><I size={13} /> {ch} <b>{n}</b></span>;
              })}
              {nextPing && <span className={s.reachNext}><BellRing size={13} /> {nextIn ? `${nextPing.ch} nudge in ${nextIn} min` : `${nextPing.ch} nudge due now`}</span>}
            </div>
          )}
        </FishTag>

        {/* ------------------------------------------------ pay + people */}
        {!rejected && (
          <div className={s.postedDuo}>
            <div className={s.pay} data-row>
              <p className={s.payLabel}><Wallet size={14} /> {payout ? "Paid to you" : "Your pay, if orders closed now"}</p>
              <CountUp value={pay} format={(n) => rupee(n)} className={s.payNum} />
              <div className={s.payRows}>
                <div><span>{kg(c.raw_kg)} × {rupee(rate)} boat rate</span><b>{rupee(baseAmt)}</b></div>
                <div className={bonus ? s.payBonus : ""}><span>Auction bonus · half of the extra</span><b>{bonus ? `+ ${rupee(bonus)}` : "—"}</b></div>
              </div>
              <p className={s.payFoot}>{payout ? <>UPI ref {payout.ref} · {time(payout.at)}</> : "Paid by UPI the moment it is packed. The bonus only grows if more people order."}</p>
            </div>

            <div className={`card ${s.told}`} data-row>
              <div className={s.toldHead}>
                <p className="eyebrow plain">Who was told</p>
                <span className={s.toldCount}>{list.length}</span>
              </div>
              {list.length === 0 && <p className="small muted">Nobody has asked for {String(info.species).toLowerCase()} yet. It is open to everyone in the app.</p>}
              <ul className={s.toldList}>
                {list.map((p) => {
                  const trail = pingsOf(p.id);
                  return (
                    <li key={p.id} data-row>
                      <span className={s.toldAv}>{initials(p.name)}</span>
                      <span className={s.toldMain}>
                        <b>{p.name} <em>{p.area}</em></b>
                        <span className={s.toldWhy}>{p.reason}</span>
                        {trail.length > 0 && (
                          <span className={s.trail}>
                            {trail.map((t) => {
                              const I = CH_ICON[t.ch] ?? Smartphone;
                              return <i key={t.step} className={s["tr_" + t.status]} title={`${t.ch}: ${t.status}`}><I size={11} /></i>;
                            })}
                          </span>
                        )}
                      </span>
                      <span className={s.toldBid}>
                        {p.qty ? <><b>{kg(p.qty)}</b><span>{p.anyp ? "any price" : `up to ${rupee(p.max)}`}</span></> : <span className={s.toldWait}>No order yet</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* ------------------------------------------------ the journey */}
      <aside className={`card ${s.journey}`}>
        <div className={s.journeyHead}>
          <p className="eyebrow plain">Where it is now</p>
          <span className={s.journeyPct}>{Math.min(doneN, 6)}<em>/6</em></span>
        </div>
        <div className={s.progress}><span data-progress style={{ width: `${pct}%` }} className={stopAt >= 0 ? s.progressBad : ""} /></div>
        <ol className={s.flow}>
          {steps.map((st, i) => {
            const done = i < doneN && i !== stopAt;
            const stop = i === stopAt;
            const now = !done && !stop && stopAt < 0 && i === doneN;
            return (
              <li key={st.k} data-step className={done ? s.flowDone : stop ? s.flowStop : now ? s.flowNow : ""}>
                <span className={s.flowDot}>{done ? <Check size={12} strokeWidth={3} /> : stop ? <X size={12} strokeWidth={3} /> : i + 1}</span>
                <span className={s.flowText}>
                  <b>{st.k} {now && <em className={s.nowChip}>Now</em>}</b>
                  <span>{stopAt >= 0 && i > stopAt ? "Stopped" : stop ? (rejected ? "Below the freshness gate" : "No orders came in") : st.d}</span>
                </span>
                {done && st.t && <time className={s.flowTime}>{time(st.t)}</time>}
              </li>
            );
          })}
        </ol>
        <div className="row">
          <button className="btn dark" onClick={() => act(() => closeTrip(tripId), "Ready for the next trip")}><Navigation size={16} /> Start a new trip</button>
          <button className="btn ghost" onClick={() => setTab("fisherman", "earnings")}>Earnings</button>
        </div>
        <Photo src={SCENE.harbour2} alt="Boats at Kasimedu harbour" className={s.postedScene} />
      </aside>
    </div>
  );
}
