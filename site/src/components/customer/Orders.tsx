"use client";
// My orders: what happened when orders closed (won at a price, or waitlisted),
// then every pack with its delivery timeline, payment and receipt, and a link
// to the pack's journey.

import { ArrowUpRight, Check, Clock3, Receipt as ReceiptIcon, RotateCcw, Truck } from "lucide-react";
import { useState } from "react";
import { setTab } from "@/components/system/apps";
import { TLink } from "@/components/system/Transition";
import { Ticket } from "@/components/ui/cards";
import { FishPhoto } from "@/components/ui/FishArt";
import { Reveal } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/Sheet";
import { type Row } from "@/lib/db";
import { ago, cx, kg, rupee, time } from "@/lib/format";
import { customer, payLabel } from "@/lib/pipeline";
import { useQuery, useTick } from "@/lib/store";
import { packsFor, resultsFor } from "./data";
import { PaySheet } from "./PaySheet";
import { Receipt } from "./Receipt";
import s from "./app.module.css";

export function Orders({ me }: { me: string }) {
  useTick(30000);
  const who = useQuery(() => customer(me), [me]);
  const results = useQuery(() => resultsFor(me), [me]) ?? [];
  const packs = useQuery(() => packsFor(me), [me]) ?? [];
  const [paying, setPaying] = useState<Row | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const due = packs.filter((p) => !p.confirmed && !p.refunded);
  const total = packs.filter((p) => p.paid && !p.refunded).reduce((a, p) => a + p.amount, 0);

  return (
    <>
      <header className={s.pageHead}>
        <div className="stack" style={{ "--gap": "14px" } as React.CSSProperties}>
          <p className="eyebrow">My orders</p>
          <h1 className="display">Orders</h1>
        </div>
        <div className={s.headStats}>
          <div><span className="big-num">{packs.length}</span><span className="label">Packs</span></div>
          <div><span className="big-num">{due.length}</span><span className="label">To pay</span></div>
          <div><span className="big-num">{rupee(total)}</span><span className="label">Paid so far</span></div>
        </div>
      </header>

      {results.length === 0 && packs.length === 0 && (
        <div className={cx("card", s.emptyCard)}>
          <p className="h3">No orders yet</p>
          <p className="small muted">Order a catch from <b>Today&apos;s catch</b>. When the operator closes orders, you&apos;ll see here whether you got it and at what price, then pay and track your pack.</p>
          <button className="btn sm dark" style={{ marginTop: 14, justifySelf: "start" }} onClick={() => setTab("customer", "today")}>See today&apos;s catch <ArrowUpRight size={14} /></button>
        </div>
      )}

      {results.length > 0 && (
        <section className={s.block}>
          <div className={s.blockHead}><h2 className="h2">When orders closed</h2><span className="muted small">One clearing price for every winner</span></div>
          <Reveal className={s.results} stagger={0.08}>
            {results.map((r) => {
              const won = r.kind === "WON";
              const saved = won && r.max > r.price ? Math.round((r.max - r.price) * r.qty) : 0;
              return (
                <Ticket key={r.catchId} tone={won ? "blue" : "paper"} live={won && r.status === "allocated"}
                  stub={<div className={s.stub}><span className="label">{won ? "Your price" : "Next boat"}</span><span className={s.stubBig}>{won ? rupee(r.price) : "Soon"}</span><span className={s.stubSmall}>{won ? "per kg" : "we'll ping you"}</span></div>}>
                  <div className={s.resultMain}>
                    <FishPhoto skey={r.skey} alt={r.species} className={s.resultImg} />
                    <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
                      <span className={s.resultKind}>{won ? <><Check size={14} strokeWidth={3} /> You got it</> : <><Clock3 size={14} /> Waitlisted</>}</span>
                      <span className={s.resultName}>{won ? kg(r.qty) + " " : ""}{r.species}</span>
                      <span className={s.resultMeta}>
                        {r.mode === "auction" ? `Auction · cleared at ${rupee(r.clearing)}/kg` : `Fixed price · ${rupee(r.base)}/kg`} · {r.boat}, {r.kuppam} · {ago(r.closed)}
                      </span>
                      {saved > 0 && <span className={s.saved}>Your limit was {rupee(r.max)}/kg · you saved {rupee(saved)}</span>}
                      {!won && <span className={s.resultMeta}>More people wanted this catch than it could feed. You&apos;re first in line for the next one.</span>}
                    </div>
                  </div>
                </Ticket>
              );
            })}
          </Reveal>
        </section>
      )}

      {packs.length > 0 && (
        <section className={s.block}>
          <div className={s.blockHead}><h2 className="h2">Packs</h2><span className="muted small">Cleaned, boneless, QR-labelled</span></div>
          <Reveal className={s.packs} stagger={0.08}>
            {packs.map((p) => <PackCard key={p.id} p={p} onPay={() => setPaying(p)} onReceipt={() => setReceipt(p.id)} />)}
          </Reveal>
        </section>
      )}

      <PaySheet pack={paying} name={who?.name ?? ""} onClose={() => setPaying(null)} />
      <Sheet open={!!receipt} onClose={() => setReceipt(null)} eyebrow="Receipt" title="Print it again" width={520}>
        {receipt && <div className={s.done}><Receipt pack={receipt} delay={0.15} /></div>}
      </Sheet>
    </>
  );
}

const STAGES = [
  { key: "packed", label: "Packed", icon: <Check size={13} strokeWidth={3} /> },
  { key: "out_for_delivery", label: "On the way", icon: <Truck size={13} /> },
  { key: "delivered", label: "Delivered", icon: <Check size={13} strokeWidth={3} /> },
];

function PackCard({ p, onPay, onReceipt }: { p: Row; onPay: () => void; onReceipt: () => void }) {
  const at = STAGES.findIndex((x) => x.key === p.status);
  const times = [p.packed, p.dispatched, p.delivered];
  const due = !p.confirmed && !p.refunded;
  return (
    <article className={cx(s.pack, p.refunded && s.packRefunded)} data-r>
      <FishPhoto skey={p.skey} alt={p.species} className={s.packImg} />
      <div className={s.packBody}>
        <div className="row spread" style={{ gap: 10 }}>
          <span className={s.packName}>{kg(p.qty)} {p.species}</span>
          <span className={s.packAmt}>{rupee(p.amount)}</span>
        </div>
        <span className="tiny muted mono">{p.order} · {p.id} · {p.boat}</span>
        {p.refunded ? (
          <p className={s.refund}><RotateCcw size={14} /> Recalled and refunded. Sorry: the catch failed a later check, so every pack from it was refunded.</p>
        ) : (
          <ol className={s.tl}>
            {STAGES.map((st, i) => (
              <li key={st.key} className={cx(i <= at && s.tlOn, i === at && s.tlNow)}>
                <span className={s.tlDot}>{i <= at ? st.icon : null}</span>
                <span className={s.tlLabel}>{st.label}</span>
                <span className={s.tlTime}>{times[i] ? time(times[i]) : "—"}</span>
              </li>
            ))}
          </ol>
        )}
        <div className={s.packFoot}>
          <span className={cx("badge", p.refunded ? "bad" : p.paid ? "fresh" : p.confirmed ? "blue" : "amber")}>
            {p.refunded ? "Refunded" : p.paid ? `Paid · ${payLabel(p.method)}` : p.confirmed ? "Cash on delivery" : "Payment due"}
          </span>
          <div className="row" style={{ gap: 8 }}>
            {due && <button className="btn sm dark" onClick={onPay}>Pay {rupee(p.amount)}</button>}
            {!due && <button className="btn sm ghost" onClick={onReceipt}><ReceiptIcon size={14} /> Receipt</button>}
            <TLink href={`/trace?id=${p.id}`} className="btn sm ghost" data-cursor="Trace">Track <ArrowUpRight size={14} /></TLink>
          </div>
        </div>
      </div>
    </article>
  );
}
