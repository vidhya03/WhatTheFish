"use client";
// The core idea, made physical: every pack hangs on a fishing line. Pull it and
// the chain the graph already knows surfaces link by link, from the pack in your
// hand back down to the boat and the fisherman on the hook. All live data:
// one trace() of a real seeded pack (Priya's grouper when it exists).

import { Anchor, ArrowUpRight, Fish, Navigation, RotateCcw, ShieldCheck, Sparkles, User, Waves } from "lucide-react";
import { useRef, useState } from "react";
import { Hook } from "@/components/brand/Logo";
import { getLenis } from "@/components/system/SmoothScroll";
import { TLink } from "@/components/system/Transition";
import { FreshRing, QR } from "@/components/ui/bits";
import { FishPhoto } from "@/components/ui/FishArt";
import { Photo } from "@/components/ui/Media";
import { TripMap } from "@/components/ui/TripMap";
import { cx, day, kg, rupee, time } from "@/lib/format";
import { gsap, reduced, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { SCENE } from "@/lib/media";
import { trace } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import { allPacks } from "./data";
import { traceUrl } from "./Receipt";
import s from "./pull.module.css";

function pickPack() {
  const ps = allPacks();
  const p = ps.find((x) => x.customer === "Priya" && x.skey === "grouper") ?? ps.find((x) => x.skey === "grouper") ?? ps[0];
  return p ? trace(p.id) : null;
}

const inOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
// bubbles drifting in the deep water: fixed seeds so server and client agree
const BUBBLES = Array.from({ length: 30 }, (_, i) => ({
  left: `${(i * 37) % 100}%`, size: 4 + ((i * 7) % 12), delay: `${-((i * 1.7) % 9)}s`, dur: `${9 + ((i * 3) % 8)}s`,
}));

export function PullLine({ onOrder }: { onOrder: () => void }) {
  const j = useQuery(pickPack);
  const root = useRef<HTMLElement>(null);
  const reel = useRef<ScrollTrigger | null>(null);
  const stops = useRef<number[]>([]);
  const [done, setDone] = useState(false);

  useGSAP(() => {
    if (!j) return;
    const el = root.current!;
    const pack = el.querySelector("[data-pack]");
    if (reduced()) return;

    // the float's bob and the hook's swing are CSS animations (pull.module.css): the compositor runs them,
    // where a GSAP loop would make the browser re-layer the whole page every frame

    // pinned and reeled by the scroll on every screen, phones included; the two
    // conditions only make it rebuild when the layout swaps at 900px
    const mm = gsap.matchMedia(el);
    mm.add({ wide: "(min-width: 901px)", narrow: "(max-width: 900px)" }, () => {
      const stage = el.querySelector<HTMLElement>("[data-stage]")!;
      const track = el.querySelector<HTMLElement>("[data-track]")!;
      const lit = el.querySelector<HTMLElement>("[data-lit]")!;
      const rope = lit.parentElement!;
      const fill = el.querySelector<HTMLElement>("[data-fill]")!;
      const bubbles = el.querySelector<HTMLElement>("[data-bubbles]")!;
      const hudN = el.querySelector<HTMLElement>("[data-hud-n]")!;
      const hudK = el.querySelector<HTMLElement>("[data-hud-k]")!;
      const hudT = el.querySelector<HTMLElement>("[data-hud-t]")!;
      const links = gsap.utils.toArray<HTMLElement>("[data-link]", el);
      const knots = links.map((li) => li.querySelector<HTMLElement>("[data-knot]")!);
      const dots = gsap.utils.toArray<HTMLElement>("[data-dot]", el);
      const swings = links.map((li) => li.querySelector<HTMLElement>("[data-swing]")!);
      const swingTo = swings.map((sw) => gsap.quickTo(sw, "rotation", { duration: 1.4, ease: "elastic.out(1, 0.28)" }));

      const dist = () => Math.max(0, track.offsetWidth - stage.clientWidth); // offsetWidth: the big parallax numbers overflow and would inflate scrollWidth
      // where each knot sits along the track, measured once per refresh
      let knotX: number[] = [];
      let ropeL = 0, ropeW = 1, stageW = stage.clientWidth, D = 0, wasDone = false;
      const measure = () => {
        stage.style.setProperty("--mid", `${stage.clientWidth / 2}px`); // 50vw counts the scrollbar; the pack above doesn't
        ropeL = rope.offsetLeft; ropeW = rope.offsetWidth || 1; stageW = stage.clientWidth; D = dist();
        const t0 = track.getBoundingClientRect().left;
        knotX = knots.map((k) => { const r = k.getBoundingClientRect(); return r.left - t0 + r.width / 2; });
        const d = dist() || 1;
        stops.current = knotX.map((x) => gsap.utils.clamp(0, 1, (x - stage.clientWidth * 0.5) / d));
      };

      // the rail's fill reaches pip n exactly when knot n reaches the middle
      const railAt = (p: number) => {
        const st = stops.current, n = st.length;
        if (!n || p <= st[0]) return 0;
        for (let k = 1; k < n; k++) if (p <= st[k]) return (k - 1 + (p - st[k - 1]) / (st[k] - st[k - 1] || 1)) / n;
        return (n - 1 + (p - st[n - 1]) / (1 - st[n - 1] || 1)) / n;
      };

      let on = -1;
      const splash = (i: number) => {
        const li = links[i];
        gsap.fromTo(knots[i], { scale: 0.6 }, { scale: 1, duration: 0.9, ease: "elastic.out(1, 0.35)" });
        gsap.fromTo(li.querySelectorAll("[data-splash]"), { scale: 0.2, autoAlpha: 0.9 }, { scale: 3, autoAlpha: 0, duration: 0.8, stagger: 0.12, ease: "power2.out" });
        gsap.fromTo(li.querySelectorAll("[data-drop]"), { x: 0, y: 0, autoAlpha: 1 }, {
          x: (k) => [-26, 4, 28][k % 3], y: (k) => [-40, -58, -36][k % 3], autoAlpha: 0, duration: 0.7, ease: "power2.out",
        });
      };
      const chapter = (i: number) => {
        if (i === on) return;
        if (i > on && i >= 0) splash(i);
        on = i;
        knots.forEach((k, n) => k.toggleAttribute("data-on", n <= i));
        dots.forEach((d, n) => { d.toggleAttribute("data-on", n <= i); d.toggleAttribute("data-now", n === i); });
        const c = i < 0 ? null : links[i];
        hudN.textContent = String(Math.max(0, i + 1)).padStart(2, "0");
        gsap.to(hudK, { duration: 0.6, scrambleText: { text: c?.dataset.k ?? "Your pack", chars: "upperCase", speed: 0.6 } });
        gsap.to(hudT, { duration: 0.6, scrambleText: { text: c?.dataset.t ?? "At your door", chars: "0123456789:·", speed: 0.6 } });
      };

      measure();
      // reeling = scrolling: the whole chain slides in sideways while the section is pinned
      const tween = gsap.to(track, {
        x: () => -dist(), ease: "none",
        scrollTrigger: {
          trigger: stage, pin: true, start: "top top", end: () => `+=${dist()}`, scrub: 0.9, anticipatePin: 1, invalidateOnRefresh: true,
          refreshPriority: 2, // built late (it waits for its data) but sits above the How and Morning pins: measure it first
          onRefresh: measure, onUpdate: (st) => { const d = st.progress > 0.97; if (d !== wasDone) { wasDone = d; setDone(d); } },
        },
        onUpdate(this: gsap.core.Tween) {
          const p = this.progress();
          const shift = p * D;
          const head = shift + stageW * 0.5; // the taut part of the line ends mid-screen (all measured once per refresh: no layout reads per frame)
          lit.style.transform = `scaleX(${gsap.utils.clamp(0, 1, (head - ropeL) / ropeW)})`;
          fill.style.transform = `scaleX(${railAt(p)})`;
          bubbles.style.transform = `translate3d(${-shift * 0.3}px,0,0)`;
          let i = -1;
          knotX.forEach((x, n) => { if (x <= head + 2) i = n; });
          chapter(i);
        },
      });
      reel.current = tween.scrollTrigger ?? null;

      // the packs hang on strings: they trail and swing with the speed of the pull
      let last = 0, lastR = 0;
      const sway = () => {
        const x = Number(gsap.getProperty(track, "x"));
        const v = x - last; last = x;
        const r = gsap.utils.clamp(-14, 14, v * 0.55);
        if (Math.abs(r - lastR) < 0.05) return; // nothing new: let the springs settle instead of restarting them every frame
        lastR = r;
        swingTo.forEach((f, n) => f(r * (n % 2 ? 1.25 : 0.85)));
      };
      gsap.ticker.add(sway);

      // each card turns to face you as it reaches the middle; photos and numbers parallax
      links.forEach((li) => {
        const card = li.querySelector("[data-card]");
        gsap.fromTo(card, { rotationY: -34, scale: 0.84, autoAlpha: 0.25, transformPerspective: 1400 }, {
          rotationY: 0, scale: 1, autoAlpha: 1, ease: "none",
          scrollTrigger: { trigger: li, containerAnimation: tween, start: "left 100%", end: "left 48%", scrub: true },
        });
        gsap.fromTo(li.querySelector("[data-pic]"), { xPercent: 9 }, {
          xPercent: -9, ease: "none", scrollTrigger: { trigger: li, containerAnimation: tween, start: "left right", end: "right left", scrub: true },
        });
        gsap.fromTo(li.querySelector("[data-num]"), { xPercent: 45 }, {
          xPercent: -60, ease: "none", scrollTrigger: { trigger: li, containerAnimation: tween, start: "left right", end: "right left", scrub: true },
        });
      });
      // the hook is let down on its string as the end of the line comes in
      const drop = gsap.timeline({ scrollTrigger: { trigger: el.querySelector("[data-hookpanel]"), containerAnimation: tween, start: "left 85%", end: "left 45%", scrub: true } });
      drop.fromTo(el.querySelector("[data-hookline]"), { scaleY: 0 }, { scaleY: 1, ease: "none" }, 0)
        .fromTo(el.querySelector("[data-hook]"), { y: -56, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: "none" }, 0);

      chapter(-1);
      ScrollTrigger.refresh(); // its pin spacer pushes the How and Morning pins further down the page
      return () => {
        gsap.ticker.remove(sway); reel.current = null;
        lit.style.transform = fill.style.transform = bubbles.style.transform = "";
        stage.style.removeProperty("--mid");
        knots.forEach((k) => k.removeAttribute("data-on"));
      };
    });

    // the pack gets a tug the moment the line goes taut
    ScrollTrigger.create({ trigger: el.querySelector("[data-stage]"), start: "top 70%", onEnter: () => gsap.fromTo(pack?.parentElement ?? null, { y: -24 }, { y: 0, duration: 1, ease: "elastic.out(1, 0.4)", clearProps: "transform" }) }); // on the wrapper: the pack itself is bobbing
    return () => mm.revert();
  }, { scope: root, dependencies: [!!j] });

  // "Pull the line": reel the reader along the whole line in one slow, steady pull
  const pull = () => {
    const l = getLenis();
    const st = reel.current;
    if (done) {
      const pk = root.current?.querySelector<HTMLElement>("[data-pack]");
      if (l && pk) l.scrollTo(pk, { offset: -260, duration: 1.8, easing: inOut });
      else pk?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (l && st) { l.scrollTo(st.end, { duration: 6, easing: inOut }); return; }
    root.current?.querySelector("[data-stage]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // jump straight to one link on the rail
  const jump = (i: number) => {
    const st = reel.current;
    const l = getLenis();
    if (!st) return;
    const y = st.start + (stops.current[i] ?? 0) * (st.end - st.start);
    if (l) l.scrollTo(y, { duration: 1.6, easing: inOut });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  if (!j) return null;
  const trip = { kuppam: j.kuppam, lat0: j.lat0, lng0: j.lng0, lats: j.lats, lngs: j.lngs, km: j.km, hours: j.hours, ok: true };
  const waste = Math.round((1 - j.fillet / j.rawKg) * 100);

  const links = [
    {
      icon: <Waves size={15} />, k: "Cleaned by", at: j.packed, title: j.cleaner, sub: `${time(j.packed)} · ${day(j.packed)}`,
      body: <>{kg(j.fillet)} of boneless fillet from {kg(j.rawKg)} whole. Head, bones and skin were {waste}% of the fish.</>,
      media: <Photo src={SCENE.cleaning} className={s.media} alt="Fish cleaned by hand at a beach market" />,
    },
    {
      icon: <Sparkles size={15} />, k: "Freshness check", at: j.scanned, title: `${j.fr} / 100 · ${j.label}`, sub: `${time(j.scanned)} · ${j.scanMode === "ai" ? "AI photo check" : "sample score"}`,
      body: <>{j.reasons.slice(0, 2).join(" · ") || "Checked from a photo the moment it landed"}. Anything under 90 is never sold.</>,
      media: <div className={s.ringBox}><FreshRing score={j.fr} size={128} stroke={10} light /></div>,
    },
    {
      icon: <Fish size={15} />, k: "Landed at", at: j.landed, title: j.kuppam, sub: `${time(j.landed)} · ${day(j.landed)}`,
      body: <>{kg(j.rawKg)} of {j.species.toLowerCase()} came off the boat onto the sand at the kuppam.</>,
      media: <Photo src={SCENE.harbour} className={s.media} alt="Fishing boats at a Chennai harbour" />,
    },
    {
      icon: <Navigation size={15} />, k: "GPS trip", at: j.ret, title: `${j.km} km out · ${j.hours} h`, sub: `${time(j.dep)} → ${time(j.ret)}`,
      body: <>Logged by {j.gps === "tag" ? "the boat's GPS tag" : "the fisherman's phone"} from shore to shore. A real trip, so its catch can be sold.</>,
      media: <div className={s.mapBox}><TripMap trip={trip} height={150} dark /><span className={s.stamp}><ShieldCheck size={13} /> GPS certified</span></div>,
    },
    {
      icon: <Anchor size={15} />, k: "Boat", at: j.dep, title: j.boat, sub: `Left ${j.kuppam} at ${time(j.dep)}`,
      body: <>A small kuppam boat, not a trawler. One boat, one trip, one catch on the graph.</>,
      media: <Photo src={SCENE.catamaran} className={s.media} alt="A kattumaram on Marina beach, Chennai" />,
    },
    {
      icon: <User size={15} />, k: "Fisherman", at: j.dep, title: j.fisherman, sub: `${j.kuppam} kuppam`,
      body: <>The other end of the line. The person whose catch this was, named on every pack.</>,
      media: <Photo src={SCENE.fisherman} className={s.media} alt="A fisherman at Marina beach, Chennai" />,
    },
  ];

  return (
    <section ref={root} className={s.pull} id="pull" aria-labelledby="pull-title">
      <div className={s.surface}>
        <div className={cx("wrap", s.surfaceIn)}>
          <p className="eyebrow">The idea</p>
          <h2 id="pull-title" className={s.title}>Pull the <em>line</em></h2>
          <p className={s.lead}>Every pack we sell hangs on a line that runs all the way back to the sea. Pull it and see who is on the other end.</p>
        </div>
      </div>

      <div className={s.water} data-water>
        {/* each wave is its own svg so the swell is a composited transform, not a repaint of the paths */}
        <div className={s.waves} aria-hidden>
          <svg className={s.waveA} viewBox="0 0 1440 80" preserveAspectRatio="none"><path d="M-120 40 C 60 10, 240 70, 420 40 S 780 10, 960 40 S 1320 70, 1500 40 S 1560 30, 1600 40 L1600 80 L-120 80 Z" /></svg>
          <svg className={s.waveB} viewBox="0 0 1440 80" preserveAspectRatio="none"><path d="M-120 50 C 80 74, 280 26, 480 50 S 880 74, 1080 50 S 1400 30, 1600 50 L1600 80 L-120 80 Z" /></svg>
        </div>

        <div className={cx("wrap", s.rig)}>
          {/* the float: a real pack, as it arrives at a customer's door */}
          <div className={s.packWrap}>
            <article className={s.pack} data-pack>
              <FishPhoto skey={j.skey} alt={j.species} className={s.packImg} />
              <div className={s.packBody}>
                <span className={s.packK}>Customer &amp; pack</span>
                <h3 className={s.packName}>{kg(j.qty)} {j.species}</h3>
                <p className={s.packFor}>For <b>{j.customer}</b> · {j.area} · {rupee(j.amount)}</p>
                <div className={s.packIds}>
                  <QR text={traceUrl(j.pack)} className={s.packQr} title="Scan to trace this pack" />
                  <span className="mono tiny">{j.order}<br />{j.pack}</span>
                </div>
              </div>
              <span className={s.eye} aria-hidden />
            </article>
            <button type="button" className={cx("btn lg", s.pullBtn)} onClick={pull} data-cursor="Pull">
              {done ? <><RotateCcw size={17} /> Back to the pack</> : <>Pull the line <span aria-hidden>↓</span></>}
            </button>
          </div>

          <span className={s.drop} aria-hidden />
        </div>

        {/* the reel: pinned, and scrolling pulls the whole line sideways out of the deep */}
        <div className={s.stage} data-stage>
          <div className={s.bubbles} data-bubbles aria-hidden>
            {BUBBLES.map((b, i) => (
              <i key={i} style={{ left: b.left, width: b.size, height: b.size, animationDelay: b.delay, animationDuration: b.dur }} />
            ))}
          </div>

          <div className={s.hud} aria-hidden>
            <div className={s.hudL}>
              <span className={s.hudN}><b data-hud-n>00</b><i>/ {String(links.length).padStart(2, "0")}</i></span>
              <span className={s.hudK} data-hud-k>Your pack</span>
            </div>
            <div className={s.hudR}>
              <span className={s.hudCap}><RotateCcw size={12} /> Rewinding time</span>
              <span className={s.hudT} data-hud-t>At your door</span>
            </div>
          </div>

          <div className={s.viewport}>
            <ol className={s.track} data-track>
              <span className={s.rope} aria-hidden><i data-lit /></span>
              <span className={s.bend} aria-hidden />

              <li className={s.intro} aria-hidden>
                <p className={s.introK}>Door → Sea</p>
                <p className={s.introBig}>Six links <em>back to the boat</em></p>
                <p className={s.introHint}><span className={s.hintDesk}>Keep scrolling, we&rsquo;re reeling it in</span><span className={s.hintTouch}>Swipe along the line</span> <span className={s.arrow}>→</span></p>
              </li>

              {links.map((l, i) => (
                <li key={l.k} className={cx(s.link, i % 2 ? s.low : s.high)} data-link data-k={l.k} data-t={`${time(l.at)} · ${day(l.at)}`}>
                  <span className={s.num} data-num aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                  <span className={s.knot} data-knot>
                    {l.icon}
                    <i data-splash /><i data-splash />
                    <b data-drop /><b data-drop /><b data-drop />
                  </span>
                  <div className={s.swing} data-swing>
                    <span className={s.string} aria-hidden />
                    <div className={s.card} data-card>
                      <div className={s.cardMedia}><div className={s.pic} data-pic>{l.media}</div></div>
                      <div className={s.cardBody}>
                        <span className={s.cardK}><span>{String(i + 1).padStart(2, "0")}</span> {l.k}</span>
                        <h3 className={s.cardTitle}>{l.title}</h3>
                        <span className={s.cardSub}>{l.sub}</span>
                        <p className={s.cardText}>{l.body}</p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}

              <li className={s.hookPanel} data-hookpanel>
                <div className={s.hookEnd}>
                  <span className={s.hookString} data-hookline aria-hidden />
                  <div className={s.hookBody} data-hook>
                    <div data-bob className={s.bob}><Hook className={s.hook} dot={false} /></div>
                    <span className={s.hookCap}>{j.fisherman} · {j.boat}</span>
                  </div>
                </div>
                <div className={s.end} data-end>
                  <p className={s.endLine}>One pack. Six links. <em>Zero guesswork.</em></p>
                  <div className={s.endCtas}>
                    <button type="button" className="btn light lg" onClick={onOrder} data-cursor="Order">Get a pack like this <ArrowUpRight size={17} /></button>
                    <TLink href={`/trace?id=${j.pack}`} className="btn on-blue lg" data-cursor="Trace">See its full journey</TLink>
                  </div>
                </div>
              </li>
            </ol>
          </div>

          <nav className={s.rail} aria-label="Links on the line">
            <span className={s.railBar} aria-hidden><i data-fill /></span>
            {links.map((l, i) => (
              <button key={l.k} type="button" className={s.dot} data-dot onClick={() => jump(i)} data-cursor="Jump">
                <span className={s.dotPip} />
                <span className={s.dotK}>{String(i + 1).padStart(2, "0")} {l.k}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
