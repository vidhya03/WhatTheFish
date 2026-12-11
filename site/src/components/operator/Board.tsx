"use client";
// Board: the day at a glance. Real harbour footage behind live numbers, boats
// at sea right now, every catch with demand against supply, and the event feed.

import { Anchor, ArrowUpRight, BadgeCheck, CreditCard, Fish, Gavel, HandCoins, OctagonAlert, Radio, ScanLine, Truck } from "lucide-react";
import { Ticket } from "@/components/ui/cards";
import { FishPhoto } from "@/components/ui/FishArt";
import { Video } from "@/components/ui/Media";
import { HeroCta, HeroCtas, HeroTitle } from "@/components/ui/Hero";
import { CountUp, Reveal } from "@/components/ui/motion";
import { ago, kg, rupee, time } from "@/lib/format";
import { VIDEO } from "@/lib/media";
import { activity, allTrips, catches, speciesList, stats, type Event } from "@/lib/pipeline";
import { useQuery, useTick } from "@/lib/store";
import { Live } from "@/components/ui/Live";
import type { Row } from "@/lib/db";
import { goTo, STATUS, statusBadge } from "./common";
import s from "./op.module.css";

const ICON: Record<Event["kind"], typeof Fish> = { trip: Anchor, ok: BadgeCheck, bad: OctagonAlert, catch: Fish, scan: ScanLine, sale: Gavel, pay: CreditCard, deliver: Truck, payout: HandCoins };

export function Board() {
  useTick(30000); // "4 min ago"; the at-sea clocks tick on their own (<Live>)
  const st = useQuery(stats);
  const cs = useQuery(catches) ?? [];
  const sea = useQuery(() => allTrips().filter((t) => t.status === "at_sea")) ?? [];
  const feed = useQuery(() => activity(20)) ?? [];
  const waste = useQuery(() => Object.fromEntries(speciesList().map((x) => [x.key, x.wastage]))) ?? {};
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  const kpis = st ? [
    { v: st.atSea, l: "Boats at sea" },
    { v: st.catches, l: "Catches traced" },
    { v: st.open, l: "Open for orders" },
    { v: st.orders, l: "Live orders" },
    { v: st.packs, l: "Packs made" },
    { v: st.delivered, l: "Delivered" },
    { v: st.revenue, l: "Collected", f: rupee },
    { v: st.toFishermen, l: "Paid to boats", f: rupee },
  ] : [];

  return (
    <div className="stack" style={{ "--gap": "clamp(28px, 4vw, 56px)" } as React.CSSProperties}>
      {/* ------------------------------------------------ the band */}
      <Video video={VIDEO.nets} className={s.band} parallax={6}>
        <div className={s.bandShade} aria-hidden />
        <div className={s.bandInner} data-hero>
          <div className="row spread">
            <p className={s.kick}><span className={s.liveDot} /> Operator console · ECR coast</p>
            <p className={s.kick}>{today}</p>
          </div>
          <div>
            <HeroTitle className={s.bandTitle} delay={0.15} words={[["Today", "solid"], ["on the", "serif"], ["coast", "outline"]]} />
            <p className={s.bandSub}>Every number below is a live query on the graph in this browser. Act in the fisherman or customer app and it moves here.</p>
            <HeroCtas>
              <HeroCta main icon="up" label="Open orders" cursor="Orders" onClick={() => goTo("orders")} />
              <HeroCta icon="up" label="Graph explorer" onClick={() => goTo("graph")} />
            </HeroCtas>
          </div>
          <div className={s.kpis}>
            {kpis.map((k) => (
              <div key={k.l} className={s.kpi}>
                <span className={s.kpiNum}><CountUp value={k.v} format={k.f ? (n) => k.f!(n) : undefined} /></span>
                <span className={s.kpiLabel}>{k.l}</span>
              </div>
            ))}
          </div>
        </div>
      </Video>

      <div className={`wrap ${s.boardGrid}`}>
        {/* ------------------------------------------------ catches */}
        <section>
          <div className="row spread" style={{ marginBottom: 18 }}>
            <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
              <p className="eyebrow">On the board</p>
              <h2 className="h2">Every catch</h2>
            </div>
            <span className="badge outline">{cs.length} catches</span>
          </div>
          <Reveal className={s.cGrid}>
            {cs.map((c) => <CatchCard key={c.id} c={c} wastage={waste[c.skey] ?? 0.5} />)}
          </Reveal>
        </section>

        {/* ------------------------------------------------ side: boats at sea + feed */}
        <aside className="stack" style={{ "--gap": "28px" } as React.CSSProperties}>
          <section>
            <div className="row spread" style={{ marginBottom: 14 }}>
              <p className="eyebrow">At sea now</p>
              <span className="badge fresh dot pulse">GPS live</span>
            </div>
            {sea.length === 0 && <p className="small muted">No boat is out right now. Start a trip in the fisherman app and it appears here.</p>}
            <Reveal className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
              {sea.map((t) => <AtSea key={t.id} t={t} />)}
            </Reveal>
          </section>
          <section className={`card ${s.feedCard}`}>
            <div className="card-head"><Radio size={16} /><h3 className="h4">Live feed</h3><span className="end tiny muted mono">newest first</span></div>
            <ol className={s.feed} data-lenis-prevent>
              {feed.map((e, i) => {
                const I = ICON[e.kind] ?? Fish;
                return (
                  <li key={i} className={s[`k_${e.kind}`]}>
                    <span className={s.feedIcon}><I size={14} /></span>
                    <span className={s.feedText}>{e.text}</span>
                    <span className={s.feedAgo}>{ago(e.at)}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

function AtSea({ t }: { t: Row }) {
  const dep = new Date(t.dep).getTime();
  const at = () => {
    const ms = Date.now() - dep;
    const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), sec = Math.floor((ms % 60e3) / 1000);
    return <span>{String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}<small>:{String(sec).padStart(2, "0")}</small></span>;
  };
  return (
    <Ticket tone="ink" live stub={<span className={s.stub}><Live>{at}</Live><em>at sea</em></span>}>
      <div className={s.tk}>
        <span className="tiny mono" style={{ opacity: 0.7 }}>{t.id}</span>
        <b className={s.tkBoat}>{t.boat}</b>
        <span className="small" style={{ opacity: 0.8 }}>{t.fisherman} · left {t.kuppam} at {time(t.dep)}</span>
      </div>
    </Ticket>
  );
}

const ACTION: Record<string, [string, string]> = { offered: ["Close orders", "orders"], allocated: ["Clean & pack", "packing"], recalled: ["View recall", "recall"] };

function CatchCard({ c, wastage }: { c: Row; wastage: number }) {
  const fillet = c.fillet ?? Math.round(c.raw * (1 - wastage) * 100) / 100;
  const demand = Math.round((c.demand ?? 0) * 100) / 100;
  const max = Math.max(fillet, demand, 0.1) * 1.08;
  const over = demand > fillet;
  const action = c.status === "packed" ? (c.settled ? ["Recall", "recall"] : ["Pay the boat", "payouts"]) : ACTION[c.status];
  return (
    <article className={s.cCard} data-r>
      <div className={s.cImgBox}>
        <FishPhoto skey={c.skey} alt={c.species} className={s.cImg} />
        <span className={`${statusBadge(c.status)} ${s.cBadge}`}>{STATUS[c.status] ?? c.status}</span>
        {c.fr != null && <span className={`${s.cFr} ${c.fr >= 95 ? s.frFresh : c.fr >= 90 ? s.frGood : s.frBad}`}><b>{c.fr}</b><small>fresh</small></span>}
      </div>
      <div className={s.cBody}>
        <h3 className={s.cName}>{c.species}</h3>
        <p className="small muted">{kg(c.raw)} whole · {c.boat} · {c.fisherman}, {c.kuppam}</p>
        {c.status !== "rejected" && (
          <div className={s.meter} title={`Orders ${demand} kg against ${fillet} kg boneless`}>
            <div className={s.meterTrack}>
              <span className={`${s.meterFill} ${over ? s.meterOver : ""}`} style={{ width: `${(demand / max) * 100}%` }} />
              <span className={s.meterMark} style={{ left: `${(fillet / max) * 100}%` }} />
            </div>
            <div className={s.meterLegend}><span>Orders <b>{kg(demand)}</b></span><span>Boneless <b>{kg(fillet)}</b>{c.fillet == null && <i> est.</i>}</span></div>
          </div>
        )}
        {c.clearing != null && <p className="small"><b className="num">{rupee(c.clearing)}/kg</b> <span className="muted">· {c.priceMode === "auction" ? "auction clearing price" : "fixed price"}</span></p>}
        <div className="row spread" style={{ marginTop: "auto" }}>
          <span className="tiny muted mono">{ago(c.landed)} · {c.id}</span>
          {action && <button type="button" className="link" onClick={() => goTo(action[1], c.id)}>{action[0]} <ArrowUpRight size={14} /></button>}
        </div>
      </div>
    </article>
  );
}
