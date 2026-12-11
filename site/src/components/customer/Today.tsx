"use client";
// Today's catch for a signed-in customer: a greeting, the catches open for orders
// (the ones picked for them first, with why and how they were told), ordering and
// changing an order, and the notifications as they would land on their phone.

import { ArrowDown, ArrowUpRight, BellRing, Check, MapPin, MessageCircle, Phone as PhoneIcon, SlidersHorizontal, Smartphone, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FreshRing, NotifyTrail, Segmented, Switch } from "@/components/ui/bits";
import { FishTag } from "@/components/ui/cards";
import { FishPhoto } from "@/components/ui/FishArt";
import { Video } from "@/components/ui/Media";
import { CountUp, Marquee, Reveal, SplitTitle } from "@/components/ui/motion";
import { setTab } from "@/components/system/apps";
import { scrollToEl } from "@/components/system/SmoothScroll";
import { Sheet } from "@/components/ui/Sheet";
import { PACKS } from "@/lib/data";
import { ago, cx, kg, rupee, time } from "@/lib/format";
import { VIDEO } from "@/lib/media";
import { activity, allTrips, cancelBid, customer, inbox, markSeen, placeBid, speciesList, stats, trail, type Event } from "@/lib/pipeline";
import { act, useQuery, useTick } from "@/lib/store";
import { offersFor, wantsFor } from "./data";
import s from "./app.module.css";

type Offer = ReturnType<typeof offersFor>[number];
const pad = (n: number) => String(n).padStart(2, "0");

export function Today({ me }: { me: string }) {
  useTick(30000);
  const who = useQuery(() => customer(me), [me]);
  const offers = useQuery(() => offersFor(me), [me]) ?? [];
  const msgs = useQuery(() => inbox(me), [me]) ?? [];
  const [ordering, setOrdering] = useState<Offer | null>(null);
  const seen = useRef(new Set<string>());

  // opening the app stops the rest of the notification chain for the catches shown
  useEffect(() => {
    const due = offers.filter((o) => o.reason && !seen.current.has(o.id) && trail(o.id, me).some((t) => t.status === "scheduled"));
    if (!due.length) return;
    due.forEach((o) => seen.current.add(o.id));
    act(() => due.forEach((o) => markSeen(o.id, me)));
  }, [offers, me]);

  const mine = offers.filter((o) => o.reason || o.qty);
  const others = offers.filter((o) => !o.reason && !o.qty);
  const hour = new Date().getHours();
  const hello = hour < 4 ? "Up before the boats" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <Deck me={me} name={who?.name ?? ""} area={who?.area ?? ""} channels={who?.channels ?? ["App"]} mine={mine} hello={hello} />

      <div className={cx("wrap", s.todayGrid)}>
        <div>
          <div className={s.blockHead} id="for-you">
            <h2 className={cx("h2", s.headCount)}>Fresh catch for you <span className={s.count}>{pad(mine.length)}</span></h2>
          </div>
          {mine.length === 0 && <Sonar me={me} channels={who?.channels ?? ["App"]} />}
          <Reveal className={s.offers} stagger={0.1}>
            {mine.map((o) => <OfferCard key={o.id} o={o} me={me} onOrder={() => setOrdering(o)} />)}
          </Reveal>

          {others.length > 0 && (
            <>
              <div className={s.blockHead} style={{ marginTop: 56 }}>
                <h2 className="h2">Also on the counter</h2>
                <span className="muted small">Open for anyone to order</span>
              </div>
              <Reveal className={s.others} stagger={0.08}>
                {others.map((o) => (
                  <article key={o.id} className={s.other} data-r>
                    <FishPhoto skey={o.skey} alt={o.species} className={s.otherImg} />
                    <div className={s.otherBody}>
                      <span className={s.otherName}>{o.species}</span>
                      <span className="small muted">{o.boat} · {o.kuppam} · {ago(o.landed)}</span>
                      <span className={s.otherPrice}>{rupee(o.base)}<small>/kg</small></span>
                    </div>
                    <button className="btn sm dark" onClick={() => setOrdering(o)}>Order</button>
                  </article>
                ))}
              </Reveal>
            </>
          )}
        </div>

        <aside className={s.phoneCol}>
          <Phone msgs={msgs} name={who?.name ?? ""} />
        </aside>
      </div>

      <OrderSheet offer={ordering} me={me} onClose={() => setOrdering(null)} />
    </>
  );
}

// ------------------------------------------------------------------ one offer
function OfferCard({ o, me, onOrder }: { o: Offer; me: string; onOrder: () => void }) {
  const tr = useQuery(() => trail(o.id, me), [o.id, me]) ?? [];
  const over = o.demand > o.supply;
  const pct = Math.min(100, (o.demand / Math.max(o.supply, 0.01)) * 100);
  const isPack = !!PACKS[o.skey];
  return (
    <article className={s.offer} data-r>
      <div className={s.offerMedia}>
        <FishPhoto skey={o.skey} alt={o.species} className={s.offerImg} />
        <FishTag className={s.offerTag} tone={o.fr >= 95 ? "paper" : "blue"}>
          <span className={s.tagLabel}>Freshness</span>
          <span className={s.tagNum}>{o.fr ?? "—"}</span>
          <span className={s.tagLabel}>{o.fr >= 95 ? "Fresh" : "Good"}</span>
        </FishTag>
      </div>
      <div className={s.offerBody}>
        <div className="row" style={{ gap: 8 }}>
          <span className="badge blue dot pulse">Open for orders</span>
          {o.reason && <span className="badge outline">Picked for you</span>}
        </div>
        <h3 className={s.offerName}>{o.species}</h3>
        <p className={s.offerMeta}>{kg(o.raw)} landed by <b>{o.fisherman}</b> on {o.boat} · {o.kuppam} · {ago(o.landed)}</p>
        {o.reason && <p className={s.offerWhy}>&ldquo;{o.reason}&rdquo;</p>}
        {tr.length > 0 && (
          <div className={s.offerTrail}>
            <span className="label">How we told you</span>
            <NotifyTrail rows={tr as { ch: string; status: string; due: string }[]} />
          </div>
        )}
        <div className={s.meter}>
          <div className={s.meterBar}><span style={{ width: `${pct}%` }} className={over ? s.meterOver : ""} /></div>
          <span className="small muted">{kg(o.demand)} ordered by {o.bidders} · {kg(o.supply)} boneless to share{over ? " · more orders than fish: a fair auction decides" : ""}</span>
        </div>
        <div className={s.offerFoot}>
          {o.qty ? (
            <>
              <div className={s.youre}>
                <span className={s.youreTick}><Check size={16} strokeWidth={3} /></span>
                <span>
                  <b>You&apos;re in · {kg(o.qty)}</b>
                  <span className="small muted" style={{ display: "block" }}>
                    {o.pp ? `${rupee(o.pp)} pack` : o.anyp ? "Any price" : `Up to ${rupee(o.max)}/kg`}{o.auto ? " · ordered for you from your preferences" : ""}
                  </span>
                </span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn sm ghost" onClick={onOrder}>Change</button>
                <button className="btn sm danger" onClick={() => act(() => cancelBid(me, o.id), "Order cancelled")}><X size={14} /> Cancel</button>
              </div>
            </>
          ) : (
            <>
              <span className={s.offerPrice}>{rupee(o.base)}<small>/kg {isPack ? "· sold in packs" : "fillet"}</small></span>
              <button className="btn dark" onClick={onOrder}>Order now <ArrowUpRight size={16} /></button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

// ------------------------------------------------------------------ order / change sheet
function OrderSheet({ offer, me, onClose }: { offer: Offer | null; me: string; onClose: () => void }) {
  const packs = offer ? PACKS[offer.skey] : undefined;
  const [qty, setQty] = useState("1");
  const [max, setMax] = useState(0);
  const [anyp, setAnyp] = useState(false);
  const [pk, setPk] = useState("0");
  useEffect(() => {
    if (!offer) return;
    setQty(String(offer.qty || 1));
    setMax(offer.max || Math.round((offer.base * 1.2) / 10) * 10);
    setAnyp(!!offer.anyp);
    setPk("0");
  }, [offer]);
  const lo = offer ? offer.base : 0, hi = offer ? Math.round((offer.base * 1.8) / 10) * 10 : 0;
  const qtys = useMemo(() => ["0.5", "1", "1.5", "2"].map((v) => ({ value: v, label: `${v} kg` })), []);
  if (!offer) return null;
  const submit = () => {
    if (packs) {
      const [q, p] = packs.sizes[Number(pk)];
      act(() => placeBid(me, offer.id, q, Math.round(p / q), false, false, p), `Ordered a ${kg(q)} pack of ${offer.species}`);
    } else {
      act(() => placeBid(me, offer.id, Number(qty), anyp ? 0 : max, anyp, false), offer.qty ? "Order updated" : `You're in for ${qty} kg of ${offer.species}`);
    }
    onClose();
  };
  const est = packs ? packs.sizes[Number(pk)][1] : Number(qty) * (anyp ? offer.base : Math.min(max, Math.max(offer.base, max)));
  return (
    <Sheet open={!!offer} onClose={onClose} eyebrow={`${offer.boat} · ${offer.kuppam}`} title={<>{offer.species}</>} width={600}>
      <div className={s.sheetFish}>
        <FishPhoto skey={offer.skey} alt={offer.species} className={s.sheetImg} />
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <span className="small muted">Boneless, cleaned, packed with a QR label</span>
          <span className={s.offerPrice}>{rupee(offer.base)}<small>/kg fixed price</small></span>
          {offer.fr != null && <span className="row small" style={{ gap: 8 }}><FreshRing score={offer.fr} size={40} stroke={4} label={false} /> Freshness {offer.fr} · checked {time(offer.landed)}</span>}
        </div>
      </div>
      {packs ? (
        <div className="field" style={{ marginTop: 22 }}>
          <span className="label">Pack size</span>
          <Segmented value={pk} onChange={setPk} options={packs.sizes.map(([q, p], i) => ({ value: String(i), label: `${kg(q)} · ${rupee(p)}` }))} />
          <p className="small muted">{packs.note}</p>
        </div>
      ) : (
        <>
          <div className="field" style={{ marginTop: 22 }}>
            <span className="label">How much (boneless)</span>
            <Segmented value={qty} onChange={setQty} options={qtys} />
          </div>
          <div className="field" style={{ marginTop: 20 }}>
            <div className="row spread"><span className="label">The most I&apos;ll pay</span><Switch checked={anyp} onChange={setAnyp} label="Any price" /></div>
            {anyp ? (
              <p className="small muted">Any price: you are served first if the catch runs short, and you pay the same clearing price as everyone else.</p>
            ) : (
              <>
                <div className={s.slider}>
                  <input type="range" min={lo} max={hi} step={10} value={max} onChange={(e) => setMax(Number(e.target.value))} aria-label="Maximum price per kg" />
                  <span className={s.sliderVal}>{rupee(max)}<small>/kg</small></span>
                </div>
                <p className="small muted">You pay the fixed {rupee(offer.base)}/kg when there is enough for everyone. If orders outrun the catch, a fair auction sets one price for all winners, never above your limit.</p>
              </>
            )}
          </div>
        </>
      )}
      <div className={s.sheetFoot}>
        <span><span className="label">Estimate</span><span className={s.est}>{rupee(est)}</span></span>
        <button className="btn dark lg" onClick={submit}>{offer.qty ? "Update order" : "Place order"} <ArrowUpRight size={17} /></button>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ phone mockup
const CH_ICON: Record<string, React.ReactNode> = { App: <Smartphone size={13} />, WhatsApp: <MessageCircle size={13} />, SMS: <MessageCircle size={13} />, "Phone call": <PhoneIcon size={13} /> };
function Phone({ msgs, name }: { msgs: ReturnType<typeof inbox>; name: string }) {
  return (
    <div className={s.phone}>
      <div className={s.phoneScreen} data-lenis-prevent>
        <div className={s.phoneBar}><span>{time(new Date().toISOString())}</span><span className={s.notch} /><span>5G</span></div>
        <p className={s.phoneTitle}>Messages for {name}</p>
        {msgs.length === 0 && <p className={s.phoneEmpty}>No messages yet. When a boat lands your fish, it shows up here.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={cx(s.bubble, m.ch === "Phone call" && s.bubbleCall)}>
            <span className={s.bubbleCh}>{CH_ICON[m.ch]} {m.ch} · {time(m.at)}</span>
            {m.ch === "Phone call"
              ? <span><b>Missed call · WhatTheFish</b><br />Fresh {m.species} at {m.kuppam}. Open the app to order.</span>
              : <span><b>Fresh {m.species} just landed</b> at {m.kuppam} on {m.boat}. Freshness {m.fr}. From {rupee(m.base)}/kg, boneless. Tap to order.</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ the deck: greeting over live footage
// A dark window onto the coast: the footage changes with the hour (night lights,
// dawn sea, or the catch itself once your fish has landed), a ticking clock, the
// fish this customer is watching for, live numbers from the boats and a running
// ticker of what just happened on the water.
const EV_TONE: Record<Event["kind"], string> = { trip: "#a9b8ff", ok: "#6dffb7", bad: "#ff8a7a", catch: "#ffd36d", scan: "#6dffb7", sale: "#a9b8ff", pay: "#f2efe6", deliver: "#6dffb7", payout: "#ffd36d" };

function Deck({ me, name, area, channels, mine, hello }: { me: string; name: string; area: string; channels: string[]; mine: Offer[]; hello: string }) {
  const ref = useRef<HTMLElement>(null);
  const st = useQuery(() => stats(), []);
  const feed = useQuery(() => activity(14), []) ?? [];
  const sp = useQuery(() => speciesList(), []) ?? [];
  const wants = useQuery(() => wantsFor(me), [me]) ?? [];
  const offers = useQuery(() => offersFor(me), [me]) ?? [];
  const hour = new Date().getHours();
  const video = mine.length ? VIDEO.bowl : hour < 6 || hour >= 19 ? VIDEO.night : VIDEO.dawn;
  const ordered = offers.filter((o) => o.qty).length;

  // a soft light follows the pointer across the footage
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(hover: hover)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--sx", `${e.clientX - r.left}px`);
      el.style.setProperty("--sy", `${e.clientY - r.top}px`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, []);

  const nums = [
    { n: st?.atSea ?? 0, k: "Boats at sea" },
    { n: st?.open ?? 0, k: "Catches open now" },
    { n: Math.round(st?.kg ?? 0), k: "Landed this week", unit: "kg" },
    { n: ordered, k: "Your orders today" },
  ];

  return (
    <section ref={ref} className={s.deck} aria-label={`Hello, ${name}`}>
      <div className={s.deckMedia} aria-hidden><Video key={video.src} video={video} className={s.deckVideo} parallax={6} /></div>
      <div className={s.deckShade} aria-hidden />
      <div className={s.deckSpot} aria-hidden />

      <div className={s.deckTop}>
        <p className={s.deckKick}>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className={s.deckKick}><i className={s.rec} /> Live · ECR coast · <LiveClock /></p>
      </div>

      <div className={s.deckMain}>
        <div className={s.hello}>
          <p className={s.helloSmall}><span className={s.helloSerif}>Hello,</span></p>
          <SplitTitle key={me} as="h1" className={s.helloName} delay={0.25}>{name}</SplitTitle>
          <p className={s.helloLead}>
            {hello}. {mine.length
              ? <>There {mine.length === 1 ? "is" : "are"} <b>{mine.length} fresh catch{mine.length === 1 ? "" : "es"}</b> waiting for you, straight off the boats.</>
              : <>Nothing for you yet today. The boats are out: we tell you the moment your fish lands.</>}
          </p>
          <div className={s.helloRow}>
            {mine.length > 0 && (
              <button className="btn light" onClick={() => scrollToEl(document.getElementById("for-you"))}>See your catch <ArrowDown size={16} /></button>
            )}
            <span className={s.glassChip}><MapPin size={13} /> {area}</span>
            <span className={s.glassChip}><BellRing size={13} /> {channels.join(" → ")}</span>
          </div>
        </div>

        <aside className={s.watch}>
          <div className={s.watchHead}>
            <span className={s.watchLabel}><span className={s.sonarDot} /> Watching the water for</span>
            <button className={s.watchEdit} onClick={() => setTab("customer", "prefs")} aria-label="Change my fish"><SlidersHorizontal size={14} /></button>
          </div>
          {wants.length === 0 && <p className={s.watchEmpty}>No fish picked yet. Tell us what you like and we will watch for it.</p>}
          <ul className={s.watchList}>
            {wants.map((w) => {
              const info = sp.find((x) => x.key === w.key);
              const live = offers.find((o) => o.skey === w.key);
              return (
                <li key={w.key} className={cx(s.watchItem, live && s.watchLive)}>
                  <FishPhoto skey={w.key} alt="" className={s.watchImg} />
                  <span className={s.watchName}>{info?.english ?? w.key}</span>
                  <span className={s.watchState}>{live ? "Landed" : w.anyp ? "Any price" : `≤ ${rupee(w.max)}`}</span>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      <div className={s.hud}>
        {nums.map((x) => (
          <div key={x.k} className={s.hudCell}>
            <span className={s.hudNum}><CountUp value={x.n} />{x.unit && <small>{x.unit}</small>}</span>
            <span className={s.hudK}>{x.k}</span>
          </div>
        ))}
      </div>

      {feed.length > 0 && (
        <Marquee className={s.ticker} speed={46} depKey={String(feed.length)}>
          {feed.map((e, i) => (
            <span key={i} className={s.tick}><i style={{ background: EV_TONE[e.kind], boxShadow: `0 0 10px ${EV_TONE[e.kind]}` }} />{e.text}<em>{ago(e.at)}</em></span>
          ))}
        </Marquee>
      )}
    </section>
  );
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return <b className={s.clock}>{now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</b>;
}

// ------------------------------------------------------------------ empty state: the sonar
// Nothing landed for this customer yet, so show the water being watched: a radar
// sweep with every boat at sea as a blip that pings as the beam passes it.
const SWEEP = 4.8; // seconds per turn
function Sonar({ me, channels }: { me: string; channels: string[] }) {
  const boats = useQuery(() => allTrips().filter((t) => t.status === "at_sea"), []) ?? [];
  const wants = useQuery(() => wantsFor(me), [me]) ?? [];
  const sp = useQuery(() => speciesList(), []) ?? [];
  const names = wants.map((w) => sp.find((x) => x.key === w.key)?.english ?? w.key);
  const blips = boats.map((b, i) => {
    let h = 0;
    for (const c of String(b.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const a = (h % 360) + i * 47, r = 0.4 + ((h >>> 8) % 45) / 100;
    const rad = (a * Math.PI) / 180;
    return { id: b.id as string, boat: b.boat as string, kuppam: b.kuppam as string, x: 50 + Math.sin(rad) * r * 50, y: 50 - Math.cos(rad) * r * 50, delay: ((a % 360) / 360) * SWEEP };
  });
  return (
    <div className={s.sonar}>
      <div className={s.radar} style={{ "--sweep": `${SWEEP}s` } as React.CSSProperties} aria-hidden>
        <i className={s.ring} style={{ inset: "0%" }} /><i className={s.ring} style={{ inset: "16%" }} /><i className={s.ring} style={{ inset: "32%" }} />
        <i className={s.axisH} /><i className={s.axisV} />
        <i className={s.beam} />
        <span className={s.home}><MapPin size={12} /></span>
        {blips.map((b) => (
          <span key={b.id} className={s.blip} style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${b.delay}s` }}>
            <i style={{ animationDelay: `${b.delay}s` }} /><em>{b.boat}</em>
          </span>
        ))}
      </div>
      <div className={s.sonarBody}>
        <span className={s.sonarKick}><span className={s.sonarDot} /> {boats.length ? `${boats.length} boat${boats.length === 1 ? "" : "s"} at sea right now` : "All boats are on the sand"}</span>
        <p className={s.sonarTitle}>Nothing landed for you <span className={s.helloSerif}>yet</span></p>
        <p className={s.sonarText}>
          We are watching for {names.length ? <b>{names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(" and ")}</b> : "the fish you pick in My fish"}.
          The moment a boat lands one, it shows up here and we message you on {channels.join(", then ")}.
        </p>
        <ol className={s.sonarSteps}>
          <li><span>01</span>Boat lands at the kuppam</li>
          <li><span>02</span>Scored for freshness, 90+ only</li>
          <li><span>03</span>You get a message, first in line</li>
        </ol>
        <button className="btn ghost" onClick={() => setTab("customer", "prefs")}><SlidersHorizontal size={15} /> Change my fish</button>
      </div>
    </div>
  );
}
