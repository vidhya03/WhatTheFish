"use client";
// The customer website's public face (signed out): a real-video hero with live
// numbers, the live activity ticker, one morning as a scroll-driven film (real footage),
// how it works in four real photographs, the product showcase of every fish we
// sell (one straight, self-looping row), and the member sign-in.

import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Clock3, Fish, MapPin, QrCode, Scissors, ShieldCheck, Sparkles, Sunrise } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Hook, Logo } from "@/components/brand/Logo";
import { getLenis, scrollToEl } from "@/components/system/SmoothScroll";
import { FreshRing } from "@/components/ui/bits";
import { IdCard } from "@/components/ui/cards";
import { FishPhoto } from "@/components/ui/FishArt";
import { LoopRail, type LoopRailApi } from "@/components/ui/LoopRail";
import { Photo, Video } from "@/components/ui/Media";
import { HeroCta, HeroCtas, HeroTitle } from "@/components/ui/Hero";
import { CountUp, Marquee, Reveal, SplitTitle, Tilt } from "@/components/ui/motion";
import { ago, cx, kg, rupee } from "@/lib/format";
import { gsap, reduced, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { CREDITS, SCENE, VIDEO } from "@/lib/media";
import { activity, catches, customers, speciesList, stats } from "@/lib/pipeline";
import { useQuery, useTick } from "@/lib/store";
import { memberHints } from "./data";
import { Morning } from "./Morning";
import { PullLine } from "./PullLine";
import s from "./landing.module.css";

export function Landing({ onPick }: { onPick: (id: string) => void }) {
  const toSignIn = () => scrollToEl(document.getElementById("signin"), -90);
  return (
    <div className={s.page}>
      <Hero onStart={toSignIn} />
      <Ticker />
      <PullLine onOrder={toSignIn} />
      <How />
      <Morning />
      <Showcase onOrder={toSignIn} />
      <SignIn onPick={onPick} />
      <Footer />
    </div>
  );
}

// ------------------------------------------------------------------ hero
export function Hero({ onStart }: { onStart: () => void }) {
  useTick(30000);
  const st = useQuery(stats);
  const best = useQuery(() => catches().find((c) => c.status === "offered") ?? catches()[0]);
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    gsap.from("[data-hero-in]", { y: 34, opacity: 0, duration: 1.1, stagger: 0.12, delay: 1.05, ease: "expo.out" });
    ref.current!.querySelectorAll<HTMLElement>("[data-scramble]").forEach((el, i) => {
      gsap.to(el, { duration: 1.6, delay: 0.3 + i * 0.25, scrambleText: { text: el.textContent ?? "", chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·→", speed: 0.5 } });
    });
  }, { scope: ref });
  return (
    <section ref={ref} className={s.heroWrap}>
      <Video video={VIDEO.dawn} className={s.hero} parallax={6}>
        <div className={s.heroShade} aria-hidden />
        <div className={s.heroTop}>
          <p className={s.kicker}><span className={s.liveDot} /> <span data-scramble>Live · Chennai, ECR coast</span></p>
          <p className={s.kicker}><span data-scramble>Sea to plate</span></p>
        </div>
        <div className={s.heroBody}>
          <HeroTitle className={s.heroTitle} label="Fish you can trace" words={[["Fish", "solid"], ["you", "solid"], ["can", "serif"], ["trace", "outline"]]} />
          <p className={s.heroSub} data-hero-in><em>to the boat,</em> the trip, the freshness check and the hands that cleaned it. Same-day, boneless, from Chennai&apos;s kuppams to your plate.</p>
          <div data-hero-in>
            <HeroCtas>
              <HeroCta main label="Order today's catch" onClick={onStart} cursor="Order" />
              <HeroCta label="How it works" onClick={() => scrollToEl(document.getElementById("how"), 0)} />
            </HeroCtas>
          </div>
        </div>
        {best && (
          <Tilt className={s.heroCard} max={6} data-hero-in>
            <FishPhoto skey={best.skey} alt={best.species} className={s.heroCardImg} />
            <div className={s.heroCardBody}>
              <span className={s.heroCardTag}>{best.status === "offered" ? "Open for orders" : "Latest catch"}</span>
              <span className={s.heroCardName}>{best.species}</span>
              <span className={s.heroCardMeta}>{best.boat} · {best.kuppam} · {ago(best.landed)}</span>
            </div>
            {best.fr != null && <div className={s.heroCardRing}><FreshRing score={best.fr} size={64} stroke={6} light /></div>}
          </Tilt>
        )}
        {st && (
          <div className={s.heroStats} data-hero-in>
            <div><span className={s.statNum}><CountUp value={st.atSea} /></span><span className={s.statLabel}>Boat at sea now</span></div>
            <div><span className={s.statNum}><CountUp value={st.catches} /></span><span className={s.statLabel}>Catches traced</span></div>
            <div><span className={s.statNum}><CountUp value={st.delivered} /></span><span className={s.statLabel}>Packs delivered</span></div>
            <div><span className={s.statNum}><CountUp value={st.toFishermen} format={(n) => rupee(n)} /></span><span className={s.statLabel}>Paid to fishermen</span></div>
          </div>
        )}
      </Video>
    </section>
  );
}

// ------------------------------------------------------------------ ticker
export function Ticker() {
  const feed = useQuery(() => activity(14)) ?? [];
  if (!feed.length) return null;
  return (
    <section className={s.ticker} aria-label="Live activity">
      <Marquee speed={60} depKey={feed.map((e) => e.at).join()}>
        {feed.map((e, i) => (
          <span key={i} className={s.tick}>
            <Hook className={s.tickHook} dot={false} />
            <b>{e.text}</b><span className={s.tickAgo}>{ago(e.at)}</span>
          </span>
        ))}
      </Marquee>
    </section>
  );
}

// ------------------------------------------------------------------ how it works
// The morning runs on a clock from 04:00 to noon: each step sits on it at the
// minute it usually happens, and carries the one record that proves it.
const DAY_FROM = 4 * 60, DAY_TO = 12 * 60;
const STEPS = [
  { n: "01", time: "05:12", where: "Uthandi, ECR", t: "Caught at dawn", proof: "GPS 12.87°N · 80.25°E", Icon: MapPin, d: "Our boats leave the ECR kuppams before sunrise. Every trip is logged by GPS, so we know exactly where and when your fish was caught.", photo: SCENE.sunrise },
  { n: "02", time: "06:40", where: "Kovalam landing", t: "Checked for freshness", proof: "Freshness 96 / 100", Icon: ShieldCheck, d: "Eyes, gills, skin. Each catch is photographed and scored the moment it lands. Anything under 90 never reaches you.", video: VIDEO.grouper },
  { n: "03", time: "07:55", where: "Kuppam bench", t: "Cleaned by hand", proof: "Boneless in 14 min", Icon: Scissors, d: "Scaled, gutted and filleted boneless by people who have done it all their lives, minutes from the shore.", photo: SCENE.cleaning },
  { n: "04", time: "11:40", where: "Your door", t: "On your plate", proof: "QR label · scan to trace", Icon: QrCode, d: "Packed, QR-labelled and on a Porter bike the same morning. Scan the label and meet the boat that caught it.", photo: SCENE.curry },
];
const minutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const onClock = (hhmm: string) => ((minutes(hhmm) - DAY_FROM) / (DAY_TO - DAY_FROM)) * 100;
const STEP_MS = 6500;

function How() {
  const ref = useRef<HTMLElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false); // pointer or focus is on the cards
  const [seen, setSeen] = useState(false); // the section is on screen
  const [auto, setAuto] = useState(false); // wide screen, motion allowed
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1101px)");
    const sync = () => setAuto(mq.matches && !reduced());
    sync(); mq.addEventListener("change", sync);
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 });
    io.observe(ref.current!);
    return () => { mq.removeEventListener("change", sync); io.disconnect(); };
  }, []);
  // tablets and phones: no timer. The section pins for a few screens and the
  // scroll walks the morning step by step, settling on each one.
  const pin = useRef<ScrollTrigger | null>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(max-width: 1100px) and (prefers-reduced-motion: no-preference)", () => {
      const last = STEPS.length - 1;
      pin.current = ScrollTrigger.create({
        trigger: ref.current, pin: true, start: "top top", end: () => `+=${window.innerHeight * 0.75 * last}`,
        anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 1, // before the Morning film below, which pins too
        // snapping fights Lenis' own smoothing; with native scroll (touch) it settles each step
        snap: getLenis() ? undefined : { snapTo: 1 / last, inertia: false, directional: false, duration: { min: 0.2, max: 0.5 }, delay: 0.08, ease: "power1.inOut" }, // the nearest step: entering the pin must not skip step 01
        onUpdate: (self) => setActive(Math.round(self.progress * last)),
      });
      return () => { pin.current = null; };
    });
    return () => mm.revert();
  }, { scope: ref });
  // pinned: a tap on a step scrolls to it, so the scroll and the step agree
  const go = (i: number) => {
    const st = pin.current;
    if (!st) { setActive(i); return; }
    const y = st.start + (i / (STEPS.length - 1)) * (st.end - st.start);
    const l = getLenis();
    if (l) l.scrollTo(y, { duration: 0.9 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };
  const hover = (i: number) => { if (!pin.current) { setHold(true); setActive(i); } };

  // the clock readout scrambles to each step's minute
  useGSAP(() => {
    const el = clock.current!;
    if (reduced()) { el.textContent = STEPS[active].time; return; }
    gsap.to(el, { duration: 0.7, scrambleText: { text: STEPS[active].time, chars: "0123456789", speed: 0.6 } });
  }, { dependencies: [active], scope: ref });
  const running = auto && seen; // the timer only exists on screen; a hover pauses it
  const play = hold ? "paused" : "running";
  const next = (active + 1) % STEPS.length;
  const at = onClock(STEPS[active].time);
  const span = next ? onClock(STEPS[next].time) - at : 100 - at; // the last step runs on to noon
  return (
    <section ref={ref} id="how" className={cx("wrap", s.section, s.how)} data-auto={auto || undefined}>
      <div className={s.howHead}>
        <div className={s.howTitleBox}>
          <p className="eyebrow">How it works</p>
          <SplitTitle as="h2" className={cx("display", s.howTitle)} trigger>Boat to plate <span className="serif" style={{ textTransform: "none" }}>by noon</span></SplitTitle>
        </div>
        <p className={s.howLead}>Four steps, every one of them on record. That is the whole idea: you should know your fish the way you know your vegetable seller.</p>
      </div>

      <div className={s.dayRow}>
        <div className={s.dayClock} aria-live="polite">
          <Sunrise size={16} aria-hidden />
          <span ref={clock} className={s.dayTime}>{STEPS[0].time}</span>
          <span className={s.dayZone}>IST</span>
        </div>
        <div className={s.dayRail} aria-hidden>
          {[4, 6, 8, 10].map((h) => (
            <span key={h} className={s.dayHour} style={{ left: `${((h * 60 - DAY_FROM) / (DAY_TO - DAY_FROM)) * 100}%` }}>{String(h).padStart(2, "0")}:00</span>
          ))}
          <span className={cx(s.dayHour, s.dayNoon)} style={{ left: "100%" }}>Noon</span>
          <i className={s.dayTrack} />
          <i className={s.dayDone} style={{ width: `${at}%` }} />
          {running && <i key={`run${active}`} className={s.dayRun} style={{ left: `${at}%`, "--w": `${span}%`, "--ms": `${STEP_MS}ms`, animationPlayState: play } as React.CSSProperties} />}
          {STEPS.map((st, i) => (
            <button key={st.n} type="button" tabIndex={-1} className={cx(s.dayDot, i <= active && s.dayDotOn, i === active && s.dayDotNow)}
              style={{ left: `${onClock(st.time)}%` }} onClick={() => go(i)}>
              <span>{st.time}</span>
            </button>
          ))}
        </div>
      </div>

      <Reveal className={s.steps} stagger={0.12}>
        {STEPS.map((st, i) => {
          const on = i === active;
          return (
            <article key={st.n} data-r className={cx(s.step, on && s.stepOn)} tabIndex={0} aria-current={on ? "step" : undefined}
              aria-label={`${st.n}. ${st.t}, ${st.time}`}
              onPointerEnter={() => hover(i)} onPointerLeave={() => setHold(false)}
              onFocus={() => hover(i)} onBlur={() => setHold(false)} onClick={() => { if (i !== active) go(i); }}>
              {st.video ? <Video video={st.video} className={s.stepMedia} /> : <Photo src={st.photo!} className={s.stepMedia} parallax={8} alt={st.t} />}
              <div className={s.stepTop}>
                <span className={s.stepStamp}><b>{st.time}</b><span className={s.stepWhere}>{st.where}</span></span>
                <span className={s.stepProof}><st.Icon size={13} aria-hidden /> {st.proof}</span>
              </div>
              <span className={s.stepGhost} aria-hidden>{st.n}</span>
              <div className={s.stepSide} aria-hidden>
                <span className={s.stepSideN}>{st.n}</span>
                <span className={s.stepSideT}>{st.t}</span>
              </div>
              <div className={s.stepBody}>
                <div className={s.stepN}>
                  <span>{st.n}</span>
                  <i className={s.stepBar}>{on && running && <i key={`bar${active}`} style={{ "--ms": `${STEP_MS}ms`, animationPlayState: play } as React.CSSProperties} onAnimationEnd={() => setActive(next)} />}</i>
                  <span>{String(STEPS.length).padStart(2, "0")}</span>
                </div>
                <h3 className={s.stepT}>{st.t}</h3>
                <p className={s.stepD}>{st.d}</p>
              </div>
            </article>
          );
        })}
      </Reveal>
    </section>
  );
}

// ------------------------------------------------------------------ product showcase
function Showcase({ onOrder }: { onOrder: () => void }) {
  const sp = useQuery(speciesList) ?? [];
  const cs = useQuery(catches) ?? [];
  const [only, setOnly] = useState(false);
  const rail = useRef<LoopRailApi>(null);
  const step = (dir: number) => rail.current?.step(dir);
  const live = useMemo(() => {
    const m: Record<string, (typeof cs)[number]> = {};
    for (const c of cs) if (!m[c.skey] || (c.status === "offered" && m[c.skey].status !== "offered")) m[c.skey] = c;
    return m;
  }, [cs]);
  const list = sp.filter((x) => !only || live[x.key]?.status === "offered").sort((a, b) => (live[b.key]?.status === "offered" ? 1 : 0) - (live[a.key]?.status === "offered" ? 1 : 0));
  return (
    <section id="catch" className={cx(s.section, s.showcase)}>
      <div className={cx("wrap", s.showHead)}>
        <div className={s.showTitle}>
          <p className="eyebrow">The counter</p>
          <SplitTitle as="h2" className={cx("display", s.showDisplay)} trigger>Today&apos;s catch</SplitTitle>
        </div>
        <p className={s.showLead}>Boneless, cleaned, sold by the kilo of fillet. Prices are fixed unless more people want a catch than it can feed.</p>
        <div className={s.showTools}>
          <div className={s.filter} role="group" aria-label="Filter">
            <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>All fish · {sp.length}</button>
            <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>Open now · {sp.filter((x) => live[x.key]?.status === "offered").length}</button>
          </div>
          <div className={s.railNav}>
            <button type="button" aria-label="Previous fish" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
            <button type="button" aria-label="Next fish" onClick={() => step(1)}><ChevronRight size={18} /></button>
          </div>
        </div>
      </div>
      {!list.length && sp.length > 0 && <p className={cx("wrap", s.showEmpty)}><Clock3 size={15} /> Nothing is open right now. The next boats land at dawn.</p>}
      <Reveal key={String(only)}>
        <LoopRail api={rail} label="Today's catch">
        {list.map((x) => {
          const c = live[x.key];
          const open = c?.status === "offered";
          return (
            <Tilt key={x.key} className={cx(s.product, open && s.productOpen)} max={4}>
              <div className={s.prodMedia}>
                <FishPhoto skey={x.key} alt={x.english} className={s.prodImg} sizes="(max-width: 900px) 80vw, 300px" />
                <span className={s.prodBadge}>{open ? <><i className={s.pulse} /> Open now</> : c ? "Sold today" : "Next boat"}</span>
                {c?.fr != null && <span className={cx(s.prodFresh, c.fr >= 95 ? s.fFresh : c.fr >= 90 ? s.fGood : s.fBad)} title="Freshness score">{c.fr}</span>}
              </div>
              <div className={s.prodBody}>
                <div className={s.prodRow}>
                  <h3 className={s.prodName}>{x.english}</h3>
                  <span className={s.prodPrice}>{rupee(x.base_price)}<small>/kg</small></span>
                </div>
                <p className={s.prodLatin}>{Math.round((1 - x.wastage) * 100)}% yield</p>
                <div className={s.prodFoot}>
                  {open
                    ? <>
                        <span className={s.prodLive}><Fish size={11} /> {kg(c.raw)} · {c.boat} · {ago(c.landed)}</span>
                        <button type="button" className={s.prodOrder} onClick={onOrder}>Order <ArrowUpRight size={12} /></button>
                      </>
                    : <span className={s.prodNote}>{c ? <><MapPin size={11} /> {c.boat}</> : <><Clock3 size={11} /> Ask to be told</>}</span>}
                </div>
              </div>
            </Tilt>
          );
        })}
        </LoopRail>
      </Reveal>
    </section>
  );
}

// ------------------------------------------------------------------ sign in
function SignIn({ onPick }: { onPick: (id: string) => void }) {
  const cs = useQuery(customers) ?? [];
  const hints = useQuery(memberHints);
  return (
    <section id="signin" className={cx("wrap", s.section)}>
      <div className={s.signGrid}>
        <div className={s.signIntro}>
          <p className="eyebrow">Members</p>
          <SplitTitle as="h2" className="display" trigger>Sign in</SplitTitle>
          <p className="lead">This is a live demo: tap a member card to sign in as them. Their preferences, offers, orders and receipts are all real records in the graph running in your browser.</p>
          <ul className={s.perks}>
            <li><Check size={16} /> Tell us your fish once. We order for you when it lands.</li>
            <li><ShieldCheck size={16} /> Freshness 90+ or it never ships. No-questions refund.</li>
            <li><Sparkles size={16} /> Pay by UPI, card, net banking, wallet or cash.</li>
          </ul>
          <Photo src={SCENE.vendors} className={s.signPhoto} parallax={6} alt="Fish vendors in Chennai" />
        </div>
        <Reveal className={s.cards} stagger={0.05}>
          {cs.map((c, i) => (
            <IdCard key={c.id} kind="customer" index={i} name={c.name} line1={c.area} line2={(c.channels || []).join(" · ")}
              code={`WTF·${c.id}`} chips={[...(hints?.tag[c.id] ? [hints.tag[c.id]] : []), ...(hints?.wants[c.id] ?? []).slice(0, 2)]}
              onClick={() => onPick(c.id)} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ footer
function Footer() {
  const [open, setOpen] = useState(false);
  return (
    <footer className={s.footer}>
      <div className="wrap">
        <div className={s.footBig}><Logo layout="inline" label={false} /></div>
        <div className={s.footRow}>
          <p className="small">Real ECR kuppams, real fish, real footage. Boats, people, prices and payments are sample data; GPS, notifications and payments are simulated. The graph lives in your browser.</p>
          <p className="small">Built on the open-source WhatTheFish project (Apache-2.0) · RelateDB · GSAP · Lenis. <button type="button" className={s.creditsBtn} onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Photo & video"} credits</button></p>
        </div>
        {open && (
          <ul className={s.credits}>
            {CREDITS.map((c) => <li key={c.what}><a href={c.source} target="_blank" rel="noreferrer">{c.what}</a> · {c.author} · {c.license}</li>)}
          </ul>
        )}
      </div>
    </footer>
  );
}
