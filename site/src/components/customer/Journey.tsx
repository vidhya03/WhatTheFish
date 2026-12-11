"use client";
// The journey of one pack, read from the graph in a single hop from the QR, told
// as a fishing line: it starts at the pack in your hand and, as you scroll (reel),
// runs back through the ride, the packing, the hands that cleaned it, the
// freshness check, the landing and the GPS-certified trip to the boat, where the
// hook waits with the fisherman's name on it.

import { Anchor, ArrowUpRight, Check, Fish, MapPin, Navigation, Package, ShieldCheck, Sparkles, Truck, Waves } from "lucide-react";
import { useRef } from "react";
import { Hook } from "@/components/brand/Logo";
import { FreshRing, QR } from "@/components/ui/bits";
import { FishPhoto } from "@/components/ui/FishArt";
import { Photo, Video } from "@/components/ui/Media";
import { HeroCta, HeroCtas, HeroTitle, type Voice } from "@/components/ui/Hero";
import { Reveal, SplitTitle } from "@/components/ui/motion";
import { TripMap } from "@/components/ui/TripMap";
import { scrollToEl } from "@/components/system/SmoothScroll";
import { TLink } from "@/components/system/Transition";
import { cx, day, kg, rupee, time } from "@/lib/format";
import { gsap, reduced, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { SCENE, VIDEO } from "@/lib/media";
import { type Journey as J } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import { allPacks } from "./data";
import { traceUrl } from "./Receipt";
import s from "./journey.module.css";

const CLIP: Record<string, { src: string; poster: string }> = { grouper: VIDEO.grouper, leatherjacket: VIDEO.leatherjacket };
/** the fish's name in the hero voice: solid words, the last one outlined and filling with the tide */
const titleWords = (name: string): [string, Voice][] => name.split(/\s+/).map((w, i, all) => [w, i === all.length - 1 ? "outline" : "solid"]);

export function Journey({ j }: { j: J }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (reduced()) return;
    const rail = root.current!.querySelector<HTMLElement>("[data-rail]");
    const box = root.current!.querySelector<HTMLElement>("[data-stops]");
    if (rail && box) gsap.fromTo(rail, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: box, start: "top 60%", end: "bottom 60%", scrub: 0.4 } });
    const hook = root.current!.querySelector("[data-railhook]");
    if (hook && box) {
      gsap.fromTo(hook, { autoAlpha: 0, y: -50 }, { autoAlpha: 1, y: 0, ease: "back.out(2)", scrollTrigger: { trigger: box, start: "bottom 78%", end: "bottom 60%", scrub: 0.4 } });
      // the swing itself is a CSS animation (journey.module.css .railBob): the compositor runs it
    }
    root.current!.querySelectorAll<HTMLElement>("[data-stop]").forEach((el) => {
      ScrollTrigger.create({ trigger: el, start: "top 62%", onEnter: () => el.classList.add(s.lit), onLeaveBack: () => el.classList.remove(s.lit) });
    });
  }, { scope: root });

  const trip = { kuppam: j.kuppam, lat0: j.lat0, lng0: j.lng0, lats: j.lats, lngs: j.lngs, km: j.km, hours: j.hours, ok: true };
  // oldest first, then flipped: the line starts at the pack and ends at the boat
  const stops = [
    { icon: <Anchor size={16} />, at: j.dep, title: `Left ${j.kuppam}`, body: <>{j.fisherman} took <b>{j.boat}</b> out before dawn. The trip was logged by {j.gps === "tag" ? "the boat's GPS tag" : "his phone's GPS"} from the moment it left the shore.</>, media: <Photo src={SCENE.silhouette} className={s.stopMedia} parallax={6} alt="Fishing boat at sunrise off Chennai" /> },
    { icon: <Navigation size={16} />, at: j.ret, title: `${j.km} km out · ${j.hours} h at sea`, body: <>The GPS track proves a real trip: at least 3 km out and between 2 and 18 hours at sea. Trip <b>certified</b>, so its catch can be sold.</>, media: <div className={s.mapBox}><TripMap trip={trip} height={260} /></div> },
    { icon: <Fish size={16} />, at: j.landed, title: `Landed ${kg(j.rawKg)} at ${j.kuppam}`, body: <>{j.species}, straight off {j.boat} onto the sand at the kuppam.</>, media: <FishPhoto skey={j.skey} alt={j.species} className={s.stopMedia} /> },
    { icon: <Sparkles size={16} />, at: j.scanned, title: `Freshness ${j.fr} · ${j.label}`, body: <><span className={s.reasons}>{j.reasons.map((r) => <span key={r}><Check size={12} strokeWidth={3} /> {r}</span>)}</span> Scored from a photo the moment it landed ({j.scanMode === "ai" ? "AI check" : "sample score"}). Anything under 90 is rejected and never sold.</>, media: <div className={s.ringBox}><FreshRing score={j.fr} size={170} stroke={12} /></div> },
    { icon: <Waves size={16} />, at: j.packed, title: `Cleaned by hand · ${kg(j.fillet)} boneless`, body: <>Scaled, gutted and filleted at the {j.cleaner}. Head, bones and skin are about {Math.round((1 - j.fillet / j.rawKg) * 100)}% of a whole fish, which is why a kilo of fillet costs more than a kilo on the beach.</>, media: <Photo src={SCENE.cleaning} className={s.stopMedia} parallax={6} alt="Fish being cleaned by hand" /> },
    { icon: <Package size={16} />, at: j.packed, title: `Packed for ${j.customer}`, body: <>{kg(j.qty)} at {rupee(j.price)}/kg = <b>{rupee(j.amount)}</b>. Order {j.order}, labelled with the QR code you scanned.</>, media: <div className={s.qrBox}><QR text={traceUrl(j.pack)} className={s.qr} /><span className="mono tiny">{j.pack}</span></div> },
    { icon: <Truck size={16} />, at: j.dispatched, title: j.dispatched ? `Out for delivery with ${j.courier}` : "Out for delivery", body: j.dispatched ? <>Picked up by a {j.courier} rider for {j.area}.</> : <>Waiting for the next {j.courier} pickup.</>, pending: !j.dispatched },
    { icon: <MapPin size={16} />, at: j.delivered, title: j.delivered ? `Delivered to ${j.area}` : `To ${j.area}`, body: j.delivered ? <>On {j.customer}&apos;s table the same day it was caught.</> : <>Arriving today.</>, pending: !j.delivered },
  ].reverse();

  return (
    <div ref={root} className={cx("page", s.page)}>
      <section className={cx("wrap", s.heroWrap)}>
        <Video video={CLIP[j.skey] ?? VIDEO.nets} className={s.hero} parallax={5}>
          <div className={s.heroShade} aria-hidden />
          <div className={s.heroTop}>
            <span className={s.kick}>The journey</span>
            <span className={s.kick}>{j.order} · {day(j.packed)}</span>
          </div>
          <div className={s.heroBody}>
            <p className={s.heroLine}>Your {kg(j.qty)} of</p>
            <HeroTitle className={s.title} delay={0.15} words={titleWords(j.species)} />
            <p className={s.heroSub}>Caught by <b>{j.fisherman}</b> on <b>{j.boat}</b>, {j.kuppam}. {j.km} km out, {j.hours} hours at sea, freshness {j.fr}.</p>
            <HeroCtas>
              <HeroCta main icon="down" label="Pull the line" cursor="Pull" onClick={() => scrollToEl(root.current?.querySelector("[data-stops]") ?? null, -120)} />
              <HeroCta icon="up" label="Order today's catch" href="/customer" />
            </HeroCtas>
          </div>
          <div className={s.heroRing}><FreshRing score={j.fr} size={110} stroke={8} light /></div>
        </Video>
      </section>

      {j.refunded && (
        <div className="wrap"><div className={s.refunded}><ShieldCheck size={20} /> This catch was recalled after a later check. Every pack from it, including this one, has been refunded in full.</div></div>
      )}

      <section className={cx("wrap", s.stopsWrap)}>
        <div className={s.facts}>
          <div><span className="label">Boat</span><b>{j.boat}</b></div>
          <div><span className="label">Fisherman</span><b>{j.fisherman}</b></div>
          <div><span className="label">Kuppam</span><b>{j.kuppam}</b></div>
          <div><span className="label">Trip</span><b>{j.km} km · {j.hours} h</b></div>
          <div><span className="label">Freshness</span><b>{j.fr} / 100</b></div>
          <div><span className="label">Status</span><b>{j.refunded ? "Refunded" : j.status === "delivered" ? "Delivered" : j.status === "out_for_delivery" ? "On the way" : "Packed"}</b></div>
        </div>

        <header className={s.lineHead}>
          <p className="eyebrow">Pull the line</p>
          <h2 className={s.lineTitle}>From your plate <em>back to the boat</em></h2>
        </header>

        <div className={s.stops} data-stops>
          <span className={s.railBg} aria-hidden />
          <span className={s.rail} data-rail aria-hidden />
          <span className={s.railHook} data-railhook aria-hidden>
            <span data-bob className={s.railBob}><Hook className={s.hookSvg} dot={false} /></span>
            <span className={s.hookCap}>The other end · <b>{j.fisherman}</b>, {j.boat}</span>
          </span>
          {stops.map((st, i) => (
            <article key={i} className={cx(s.stop, st.pending && s.pending)} data-stop>
              <span className={s.dot}>{st.icon}</span>
              <div className={s.stopText}>
                <span className={s.stopAt}>{st.at ? `${time(st.at)} · ${day(st.at)}` : "Pending"}</span>
                <h2 className={s.stopTitle}>{st.title}</h2>
                <p className={s.stopBody}>{st.body}</p>
              </div>
              {st.media && <div className={s.stopSide}>{st.media}</div>}
            </article>
          ))}
        </div>

        <div className={s.promise}>
          <Photo src={SCENE.curry} className={s.promiseImg} parallax={6} alt="Fish curry with rice" />
          <div className={s.promiseBody}>
            <p className="eyebrow plain" style={{ color: "var(--on-blue-muted)" }}>Our promise</p>
            <h2 className={s.promiseTitle}>If it doesn&apos;t feel fresh, it&apos;s free.</h2>
            <p>No-questions refund. And because every pack is linked to its catch, one bad check recalls every pack from that boat in a single step.</p>
            <TLink href="/customer" className="btn light" data-cursor="Shop">Order fresh fish <ArrowUpRight size={16} /></TLink>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PackPicker({ missing }: { missing: string | null }) {
  const packs = useQuery(allPacks) ?? [];
  return (
    <div className="page">
      <div className="wrap">
        <header className={s.pickHead}>
          <p className="eyebrow">The journey</p>
          <SplitTitle className="display">Trace a pack</SplitTitle>
          <p className="lead">{missing ? <>We couldn&apos;t find pack <b className="mono">{missing}</b> in this browser&apos;s graph (the demo keeps its data per browser). </> : null}Scan the QR on a pack, or pick one of today&apos;s packs below to see its whole journey from the boat.</p>
        </header>
        <Reveal className={s.pickGrid} stagger={0.05}>
          {packs.map((p) => (
            <TLink key={p.id} href={`/trace?id=${p.id}`} className={s.pick} data-r data-cursor="Trace">
              <FishPhoto skey={p.skey} alt={p.species} className={s.pickImg} />
              <span className={s.pickBody}>
                <span className={s.pickName}>{kg(p.qty)} {p.species}</span>
                <span className="small muted">For {p.customer} · {p.boat}</span>
                <span className="tiny mono muted">{p.order} · {p.id}</span>
              </span>
              <ArrowUpRight size={20} className={s.pickGo} />
            </TLink>
          ))}
          {packs.length === 0 && <p className="muted">No packs yet. Packs are made when the operator closes orders on a catch.</p>}
        </Reveal>
      </div>
    </div>
  );
}
