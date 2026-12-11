"use client";
// Fisherman app, signed out: real footage of a net being thrown, the promise in
// English, the demo fishing licences to sign in with, and three steps
// told with real photos from the Chennai coast.

import { HeroCta, HeroCtas, HeroTitle } from "@/components/ui/Hero";
import { SplitTitle, Reveal } from "@/components/ui/motion";
import { Video } from "@/components/ui/Media";
import { IdCard } from "@/components/ui/cards";
import { scrollToEl } from "@/components/system/SmoothScroll";
import { SCENE, VIDEO } from "@/lib/media";
import { allTrips, fishermen } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import { toast } from "@/lib/store";
import { HowItWorks } from "./HowItWorks";
import s from "./fisherman.module.css";

export function SignedOut({ onPick }: { onPick: (id: string) => void }) {
  const fs = useQuery(fishermen) ?? [];
  const atSea = useQuery(() => new Set(allTrips().filter((t) => t.status === "at_sea").map((t) => t.boatId))) ?? new Set<string>();

  return (
    <div className={s.out}>
      <section className={s.heroWrap}>
        <div className={s.hero}>
          <Video video={VIDEO.netThrow} className={s.heroMedia} />
          <div className={s.heroShade} aria-hidden />
          <div className={s.heroTop}>
            <p className={s.kicker}><span className={s.liveDot} /> Fisherman app · ECR coast</p>
          </div>
          <div className={s.heroBody}>
            <HeroTitle className={s.heroTitle} delay={0.15} words={[["Sold", "solid"], ["before", "serif"], ["you", "solid"], ["dock", "outline"]]} />
            <p className={s.heroSub}>Log the trip with GPS, scan the catch, and it goes straight to the families in Chennai who asked for that fish. Paid the same day.</p>
            <HeroCtas>
              <HeroCta main icon="down" label="Sign in with your licence" cursor="Sign in" onClick={() => scrollToEl(document.getElementById("signin"))} />
              <HeroCta label="How it works" onClick={() => scrollToEl(document.getElementById("how"), 0)} />
            </HeroCtas>
          </div>
          <div className={s.heroFacts}>
            <div><b>≥ 3 km</b><span>GPS-certified trips</span></div>
            <div><b>90+</b><span>Freshness gate</span></div>
            <div><b>50%</b><span>Of the auction bonus to the boat</span></div>
            <div><b>Same day</b><span>UPI payout</span></div>
          </div>
        </div>
      </section>

      <section className="wrap" id="signin" style={{ marginTop: "clamp(56px, 8vw, 110px)" }}>
        <div className={s.secHead}>
          <p className="eyebrow">Demo licences · tap one to sign in</p>
          <SplitTitle as="h2" className="h1" trigger>Pick your <span className="serif">licence</span></SplitTitle>
          <p className="lead">Four boats from four kuppams on the ECR. One of them is out at sea right now.</p>
        </div>
        <Reveal className={s.licences}>
          {fs.map((f, i) => (
            <IdCard key={f.id} kind="fisherman" index={i} name={f.name} line1={f.boatName} line2={`${f.kuppam} kuppam`}
              code={`${f.boat} · ${String(f.phone).slice(0, 6)}···`}
              chips={[atSea.has(f.boat) ? "At sea now" : "In harbour", "GPS: " + (i % 2 ? "boat tag" : "phone")]}
              onClick={() => { onPick(f.id); toast(`Signed in as ${f.name} · ${f.boatName}`); }} />
          ))}
        </Reveal>
      </section>

      <HowItWorks />
    </div>
  );
}
