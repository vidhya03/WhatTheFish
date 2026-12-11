"use client";
// "How it works" on the signed-out fisherman page: three chapters that stack as
// you scroll (each one pins, the one beneath sinks back), each with a real
// photo and a small live instrument that plays the step out: the GPS route
// drawing past the 3 km line, the freshness gauge clearing the 90 gate, the
// payout counting up into the account.

import { useRef } from "react";
import { Check, Gauge, MapPinned, Wallet } from "lucide-react";
import { SplitTitle } from "@/components/ui/motion";
import { Photo } from "@/components/ui/Media";
import { gsap, reduced, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { SCENE } from "@/lib/media";
import h from "./how.module.css";

const STEPS = [
  {
    n: "01", tone: "paper", icon: MapPinned, photo: SCENE.launch, place: "Mahabalipuram · 05:42",
    verb: "Go out", facts: ["≥ 3 km offshore", "2–18 h at sea", "Phone or boat tag"], title: "Go out. GPS logs it.",
    line: "Tap “Going fishing”. Your phone or the boat tag records the trip: at least 3 km out, 2 to 18 hours at sea. No trip, no sale.",
  },
  {
    n: "02", tone: "blue", icon: Gauge, photo: SCENE.harbour, place: "Kasimedu harbour · 10:06",
    verb: "Land it", facts: ["Weigh", "Photo", "Score 90+"], title: "Land it. Scan it.",
    line: "Weigh the catch and snap a photo. It needs a freshness score of 90 or more to go on sale. The customer sees the score.",
  },
  {
    n: "03", tone: "ink", icon: Wallet, photo: SCENE.vendors, place: "Chennai · 16:12",
    verb: "Get paid", facts: ["Buyers who asked go first", "Fixed rate per kg", "UPI same day"], title: "Sold. Paid today.",
    line: "People who asked for this fish are told first. You get a fixed rate per kilo the same day, plus half of anything the auction adds.",
  },
] as const;

// The worked example the instruments play out.
const KG = 18.4, RATE = 420, BONUS = 912;
const FIXED = Math.round(KG * RATE); // 7,728
const TOTAL = FIXED + BONUS; // 8,640
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export function HowItWorks() {
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    const el = root.current!;
    const cards = gsap.utils.toArray<HTMLElement>(el.querySelectorAll("[data-card]"));
    const q = (c: HTMLElement, sel: string) => c.querySelector<HTMLElement>(sel)!;
    const qa = (c: HTMLElement, sel: string) => Array.from(c.querySelectorAll<HTMLElement>(sel));
    const rail = el.querySelector<HTMLElement>("[data-rail]")!;
    const dots = qa(el, "[data-dot]");

    // Final state of every instrument, used for reduced motion.
    const boatAt = (end: number) => {
      const route = el.querySelector<SVGPathElement>("[data-route]")!;
      gsap.set(el.querySelector("[data-boat]"), { motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5], autoRotate: true, end } });
    };
    if (reduced()) {
      qa(el, "[data-final]").forEach((n) => { n.textContent = n.dataset.final!; });
      boatAt(1);
      return;
    }
    boatAt(0);

    const mm = gsap.matchMedia();
    mm.add("(min-width: 961px)", () => {
      // Each card sinks back and dims as the next one slides over it.
      cards.forEach((c, i) => {
        const next = cards[i + 1];
        if (!next) return;
        gsap.to(c, {
          scale: 0.9 + i * 0.025, ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top 30%", scrub: true },
        });
        gsap.to(q(c, "[data-dim]"), {
          opacity: 0.55, ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top 30%", scrub: true },
        });
      });
      // Progress rail across the chapters.
      gsap.fromTo(rail, { scaleX: 0 }, {
        scaleX: 1, ease: "none",
        scrollTrigger: { trigger: el.querySelector("[data-stack]"), start: "top 60%", end: "bottom 85%", scrub: true },
      });
    });

    cards.forEach((c, i) => {
      // Light the matching chapter dot.
      ScrollTrigger.create({
        trigger: c, start: "top 60%", end: "bottom 40%",
        onToggle: (self) => dots[i]?.classList.toggle(h.on, self.isActive),
      });

      // Big numeral and photo open as the card arrives.
      gsap.from(q(c, "[data-num]"), { yPercent: 40, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: c, start: "top 75%" } });
      gsap.fromTo(q(c, "[data-photo]"), { clipPath: "inset(12% 12% 12% 12% round 28px)" }, {
        clipPath: "inset(0% 0% 0% 0% round 22px)", duration: 1.6, ease: "expo.out", scrollTrigger: { trigger: c, start: "top 80%" },
      });
      gsap.from(qa(c, "[data-in]"), { y: 28, opacity: 0, duration: 1, stagger: 0.07, ease: "expo.out", scrollTrigger: { trigger: c, start: "top 70%" } });

      // The instrument for this step.
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
      ScrollTrigger.create({ trigger: c, start: "top 55%", once: true, onEnter: () => tl.play() });

      if (i === 0) {
        const route = c.querySelector<SVGPathElement>("[data-route]")!, boat = q(c, "[data-boat]");
        const km = q(c, "[data-km]"), hrs = q(c, "[data-hrs]");
        const o = { p: 0 };
        tl.from(q(c, "[data-ring]"), { drawSVG: "0%", duration: 1.1, ease: "power2.out" })
          .fromTo(route, { drawSVG: "0%" }, { drawSVG: "100%", duration: 2.2 }, 0.3)
          .to(boat, { motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5], autoRotate: true }, duration: 2.2 }, 0.3)
          .to(o, {
            p: 1, duration: 2.2, onUpdate: () => {
              km.textContent = (o.p * 3.4).toFixed(1);
              const m = Math.round(o.p * 252);
              hrs.textContent = `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
            },
          }, 0.3)
          .from(q(c, "[data-ok]"), { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2.4)" }, "-=0.2");
      }
      if (i === 1) {
        const score = q(c, "[data-score]"), o = { v: 0 };
        tl.fromTo(q(c, "[data-arc]"), { drawSVG: "0%" }, { drawSVG: "94%", duration: 2, ease: "expo.out" })
          .to(o, { v: 94, duration: 2, ease: "expo.out", onUpdate: () => { score.textContent = String(Math.round(o.v)); } }, 0)
          .from(q(c, "[data-gate]"), { opacity: 0, scale: 0.4, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(3)" }, 0.6)
          .from(q(c, "[data-ok]"), { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2.4)" }, 1.4);
      }
      if (i === 2) {
        const amt = q(c, "[data-amt]"), o = { v: 0 };
        tl.from(qa(c, "[data-seg]"), { scaleX: 0, transformOrigin: "0 50%", duration: 1.1, stagger: 0.5, ease: "expo.out" })
          .to(o, { v: TOTAL, duration: 1.8, ease: "expo.out", onUpdate: () => { amt.textContent = inr(o.v); } }, 0)
          .from(qa(c, "[data-leg]"), { opacity: 0, y: 8, duration: 0.5, stagger: 0.5 }, 0.2)
          .from(q(c, "[data-ok]"), { scale: 0.6, opacity: 0, duration: 0.6, ease: "back.out(2.4)" }, 1.4);
      }
    });

    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} className={`wrap ${h.how}`} id="how">
      <div className={h.head}>
        <div className={h.headText}>
          <p className="eyebrow">How it works</p>
          <SplitTitle as="h2" className="h1" trigger>Three taps from <span className="serif">sea</span> to sale</SplitTitle>
        </div>
        <div className={h.chapters} aria-hidden>
          {STEPS.map((st) => (
            <span key={st.n} className={h.chapter} data-dot><i>{st.n}</i>{st.verb}</span>
          ))}
          <span className={h.railTrack}><span className={h.rail} data-rail /></span>
        </div>
      </div>

      <ol className={h.stack} data-stack>
        {STEPS.map((st, i) => {
          const I = st.icon;
          return (
            <li key={st.n} className={`${h.card} ${h[st.tone]}`} data-card style={{ "--i": i } as React.CSSProperties}>
              <div className={h.dim} data-dim aria-hidden />
              <div className={h.photoCol} data-photo>
                <Photo src={st.photo} alt="" className={h.photo} parallax={8} />
                <div className={h.photoShade} aria-hidden />
                <span className={h.place}><span className={h.pin} />{st.place}</span>
                <span className={h.num} data-num aria-hidden>{st.n}</span>
              </div>

              <div className={h.body}>
                <div className={h.top} data-in>
                  <span className={h.stepN}>Step {st.n} / 03</span>
                  <span className={h.icon}><I size={20} /></span>
                </div>
                <h3 className={h.title} data-in>{st.title}</h3>
                <p className={h.line} data-in>{st.line}</p>
                <ul className={h.facts} data-in>
                  {st.facts.map((f) => <li key={f}>{f}</li>)}
                </ul>
                <div className={h.inst} data-in>
                  {i === 0 && <GpsInstrument />}
                  {i === 1 && <FreshInstrument />}
                  {i === 2 && <PayInstrument />}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function GpsInstrument() {
  return (
    <div className={h.gps}>
      <svg viewBox="0 0 320 150" className={h.map} aria-hidden>
        <defs>
          <pattern id="how-grid" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M16 0H0V16" fill="none" stroke="currentColor" strokeOpacity="0.08" />
          </pattern>
        </defs>
        <rect width="320" height="150" fill="url(#how-grid)" />
        {/* coast */}
        <path d="M0 0H46C58 24 40 44 52 66C64 88 44 108 56 128C60 136 58 144 56 150H0Z" className={h.land} />
        {/* the 3 km line */}
        <path data-ring d="M214 -48A220 220 0 0 1 265 183" className={h.ring} />
        <text x="282" y="142" className={h.ringLbl}>3 KM</text>
        {/* the trip */}
        <path data-route d="M58 108C96 110 120 86 150 76S214 58 248 40S290 30 300 44" className={h.route} />
        <circle cx="58" cy="108" r="4" className={h.port} />
        <g data-boat><path d="M-7 -4L7 0L-7 4Z" className={h.boat} /></g>
      </svg>
      <div className={h.readouts}>
        <div><b><span data-km data-final="3.4">0.0</span> km</b><span>Offshore</span></div>
        <div><b data-hrs data-final="4h 12m">0h 00m</b><span>At sea</span></div>
        <span className={h.ok} data-ok><Check size={14} strokeWidth={3} /> Trip certified</span>
      </div>
    </div>
  );
}

function FreshInstrument() {
  // A 270° gauge, gap at the bottom. Gate tick at 90.
  const R = 54, C = 2 * Math.PI * R, ARC = C * 0.75;
  const gate = (() => { const a = (135 + 270 * 0.9) * (Math.PI / 180); return { x: 70 + R * Math.cos(a), y: 70 + R * Math.sin(a) }; })();
  return (
    <div className={h.fresh}>
      <svg viewBox="0 0 140 140" className={h.gauge} aria-hidden>
        <circle cx="70" cy="70" r={R} className={h.gTrack} strokeDasharray={`${ARC} ${C}`} transform="rotate(135 70 70)" />
        <path data-arc className={h.gFill}
          d={`M ${70 + R * Math.cos((135 * Math.PI) / 180)} ${70 + R * Math.sin((135 * Math.PI) / 180)} A ${R} ${R} 0 1 1 ${70 + R * Math.cos((45 * Math.PI) / 180)} ${70 + R * Math.sin((45 * Math.PI) / 180)}`} />
        <circle data-gate cx={gate.x} cy={gate.y} r="5" className={h.gGate} />
      </svg>
      <div className={h.gCenter}>
        <b data-score data-final="94">0</b>
        <span>Freshness</span>
      </div>
      <div className={h.freshSide}>
        <div className={h.kv}><span>Catch</span><b>Seer fish · {KG} kg</b></div>
        <div className={h.kv}><span>Gate</span><b>90+ to sell</b></div>
        <span className={h.ok} data-ok><Check size={14} strokeWidth={3} /> On sale</span>
      </div>
    </div>
  );
}

function PayInstrument() {
  return (
    <div className={h.pay}>
      <div className={h.payTop}>
        <div>
          <span className={h.payLbl}>Paid to your UPI</span>
          <b className={h.amt} data-amt data-final={inr(TOTAL)}>₹0</b>
        </div>
        <span className={h.ok} data-ok><Check size={14} strokeWidth={3} /> 16:12 · same day</span>
      </div>
      <div className={h.bar}>
        <span data-seg className={h.segA} style={{ flex: FIXED }} />
        <span data-seg className={h.segB} style={{ flex: BONUS }} />
      </div>
      <div className={h.legend}>
        <span data-leg><i className={h.segA} />{KG} kg × ₹{RATE} · {inr(FIXED)}</span>
        <span data-leg><i className={h.segB} />Half the auction bonus · {inr(BONUS)}</span>
      </div>
    </div>
  );
}
