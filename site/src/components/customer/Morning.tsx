"use client";
// "Caught at dawn, on your plate by noon", told as a short film you scroll.
//
// The stage pins for a few screens. Real footage plays full bleed: the boats
// going out in the dark, the nets coming in, the catch in the bowl, and the
// plate. Each scene wipes up over the last, a giant clock counts the minutes
// from 04:30 to 11:45 as you scroll, and the rail along the bottom fills in.

import { useRef } from "react";
import { Hook } from "@/components/brand/Logo";
import { asset } from "@/lib/db";
import { cx } from "@/lib/format";
import { gsap, reduced, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { Img } from "@/components/ui/Media";
import { SCENE, VIDEO } from "@/lib/media";
import m from "./morning.module.css";

type Scene = { t: string; min: number; k: string; d: string; video?: { src: string; poster: string }; photo?: string; pos?: string };

const SCENES: Scene[] = [
  { t: "04:30", min: 270, k: "Boats leave the kuppam", d: "Lights on the water before the sky turns. Every trip is logged by GPS from the moment the boat leaves the sand.", video: VIDEO.night, pos: "50% 62%" },
  { t: "06:15", min: 375, k: "Nets in, catch landed", d: "Hauled aboard by hand and run straight back to the sand. The clock on your fish starts here.", video: VIDEO.nets, pos: "50% 50%" },
  { t: "08:00", min: 480, k: "Scored, then cleaned", d: "Photographed and freshness-scored the moment it lands. Under 90 never ships. Then filleted boneless by hand.", video: VIDEO.bowl, pos: "50% 50%" },
  { t: "11:45", min: 705, k: "On your plate", d: "Packed, QR-labelled and on a bike the same morning. Every pack carries the boat, the trip and the score that got it to you.", photo: SCENE.curry },
];
const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (min: number) => `${pad(Math.floor(min / 60))}:${pad(Math.round(min) % 60)}`;

export function Morning() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(() => {
    const root = ref.current!;
    const stage = root.querySelector<HTMLElement>("[data-stage]")!;
    const scenes = [...root.querySelectorAll<HTMLElement>("[data-scene]")];
    const media = scenes.map((s) => s.querySelector<HTMLElement>("[data-media]")!);
    const inners = scenes.map((s) => s.querySelector<HTMLElement>("[data-inner]")!);
    const edges = [...root.querySelectorAll<HTMLElement>("[data-edge]")];
    const caps = [...root.querySelectorAll<HTMLElement>("[data-cap]")];
    const fills = [...root.querySelectorAll<HTMLElement>("[data-fill]")];
    const stops = [...root.querySelectorAll<HTMLElement>("[data-stop]")];
    const digits = [...root.querySelectorAll<HTMLElement>("[data-digit]")];
    const count = root.querySelector<HTMLElement>("[data-count]")!;
    const plate = root.querySelector<HTMLElement>("[data-plate]");
    const vids = scenes.map((s) => s.querySelector<HTMLVideoElement>("video"));
    const still = reduced();

    // Only the footage you can actually see plays: the section has to be on screen, and
    // of the scenes only the one showing (plus the next, once its wipe is near). Three
    // full-screen videos decoding at once is what made this section stutter on phones.
    const HOLD = 0.7, MOVE = 1;
    const starts: number[] = [0]; // timeline time each scene starts to wipe in
    let near = false, t = 0;
    const sync = () => {
      vids.forEach((v, i) => {
        if (!v) return;
        const from = (starts[i] ?? Infinity) - MOVE * 0.6, to = (starts[i + 1] ?? Infinity) + MOVE;
        const want = near && !still && !document.hidden && t >= from && t <= to;
        if (want) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause();
      });
    };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; sync(); }, { rootMargin: "80px" });
    io.observe(root);
    document.addEventListener("visibilitychange", sync);

    let shown = "";
    const clock = { min: SCENES[0].min };
    const paint = () => {
      const s = fmt(clock.min).replace(":", "");
      if (s === shown) return;
      shown = s;
      digits.forEach((d, i) => (d.textContent = s[i]));
    };
    paint();

    let on = -1;
    const active = (i: number) => {
      if (i === on) return;
      on = i;
      count.textContent = pad(i + 1);
      stops.forEach((st, n) => { st.toggleAttribute("data-on", n <= i); st.toggleAttribute("data-now", n === i); });
    };
    active(0);

    // starting state
    // the wipe: each scene slides up from below while its contents slide down by the same
    // amount, so the picture stays put and only the edge moves (transforms only, no clip-path repaint)
    if (still) gsap.set(scenes.slice(1), { autoAlpha: 0 });
    else { gsap.set(scenes.slice(1), { yPercent: 100 }); gsap.set(inners.slice(1), { yPercent: -100 }); }
    gsap.set(caps.slice(1), { autoAlpha: 0, y: 40 });
    gsap.set(fills, { scaleX: 0 });
    gsap.set(edges, { autoAlpha: 0 });
    if (!still) gsap.set(media, { scale: 1.14 });
    if (plate) gsap.set(plate, { autoAlpha: 0, y: 120, rotate: 7 });

    const mids: number[] = []; // timeline times where each new scene takes over
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: stage, pin: true, start: "top top", end: () => `+=${window.innerHeight * 3.6}`, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true,
      },
      onUpdate() {
        t = tl.time();
        active(mids.filter((x) => t >= x).length);
        sync();
      },
    });

    // the first scene drifts while you read it
    if (!still) tl.to(media[0], { scale: 1.06, duration: HOLD }, 0);
    else tl.to({}, { duration: HOLD });

    for (let i = 1; i < SCENES.length; i++) {
      const at = tl.duration();
      starts.push(at);
      mids.push(at + MOVE * 0.5);
      if (still) {
        tl.to(scenes[i], { autoAlpha: 1, duration: MOVE }, at);
      } else {
        // the new scene rises over the old one; a line of light rides its edge
        tl.to(scenes[i], { yPercent: 0, duration: MOVE, ease: "power2.inOut" }, at)
          .to(inners[i], { yPercent: 0, duration: MOVE, ease: "power2.inOut" }, at)
          .fromTo(media[i], { scale: 1.32, yPercent: 8 }, { scale: 1.08, yPercent: 0, duration: MOVE, ease: "power2.out", immediateRender: false }, at)
          .to(media[i - 1], { yPercent: -12, scale: "+=0.04", duration: MOVE, ease: "power2.inOut" }, at)
          .fromTo(edges[i - 1], { y: () => stage.clientHeight, autoAlpha: 1 }, { y: 0, duration: MOVE, ease: "power2.inOut", immediateRender: false }, at)
          .to(edges[i - 1], { autoAlpha: 0, duration: 0.15 }, at + MOVE - 0.15);
      }
      tl.to(clock, { min: SCENES[i].min, duration: MOVE, ease: "power1.inOut", onUpdate: paint }, at)
        .to(fills[i - 1], { scaleX: 1, duration: MOVE, ease: "power1.inOut" }, at)
        .to(caps[i - 1], { autoAlpha: 0, y: -40, duration: MOVE * 0.35, ease: "power2.in" }, at + MOVE * 0.2)
        .to(caps[i], { autoAlpha: 1, y: 0, duration: MOVE * 0.45, ease: "power2.out" }, at + MOVE * 0.42);
      if (i === SCENES.length - 1 && plate) tl.to(plate, { autoAlpha: 1, y: 0, rotate: -4, duration: MOVE * 0.8, ease: "power3.out" }, at + MOVE * 0.3);
      // hold the scene, still slowly drifting
      if (!still) tl.to(media[i], { scale: 1.02, duration: HOLD }, at + MOVE);
      else tl.to({}, { duration: HOLD }, at + MOVE);
    }
    tl.to(fills[fills.length - 1], { scaleX: 1, duration: HOLD * 0.8 }, tl.duration() - HOLD * 0.8);

    ScrollTrigger.refresh();
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, { scope: ref });

  return (
    <section ref={ref} className={m.morning} aria-label="Caught at dawn, on your plate by noon">
      <div className={m.stage} data-stage>
        <div className={m.scenes} aria-hidden>
          {SCENES.map((sc, i) => (
            <div key={sc.t} className={m.scene} data-scene style={{ zIndex: i + 1 }}>
              <div className={m.inner} data-inner>
                <div className={m.media} data-media>
                  {sc.video
                    ? <video src={asset(sc.video.src)} poster={asset(sc.video.poster)} muted loop playsInline disablePictureInPicture preload={i === 0 ? "metadata" : "none"} style={{ objectPosition: sc.pos }} />
                    : <Img src={sc.photo!} alt="" sizes="(max-width: 720px) 100vw, 50vw" className={m.plateBg} />}
                </div>
              </div>
            </div>
          ))}
          {SCENES.slice(1).map((sc) => <i key={sc.t} className={m.edge} data-edge />)}
        </div>
        <div className={m.shade} aria-hidden />
        <div className={m.grain} aria-hidden />

        <div className={m.plate} data-plate aria-hidden>
          <Img src={SCENES[3].photo!} alt="" sizes="(max-width: 720px) 0px, 30vw" />
          <span className={m.plateTag}><i /> Delivered · 11:45</span>
        </div>

        <div className={m.ui}>
          <div className={m.top}>
            <p className={m.kick}><Hook className={m.hook} dot={false} /> One morning</p>
            <p className={m.kick}><span className={m.rec} /> ECR coast · <b data-count>01</b> / {pad(SCENES.length)}</p>
          </div>

          <h2 className={m.title}>
            <span className={m.titleSans}>Caught at dawn</span>
            <span className={m.titleSerif}>on your plate by noon</span>
          </h2>

          <div className={m.mid}>
            <p className={m.clock} aria-hidden>
              <span data-digit>0</span><span data-digit>4</span><span className={m.colon}>:</span><span data-digit>3</span><span data-digit>0</span>
              <small>AM</small>
            </p>
            <div className={m.caps}>
              {SCENES.map((sc, i) => (
                <div key={sc.t} className={m.cap} data-cap>
                  <span className={m.capN}>{pad(i + 1)} · {sc.t}</span>
                  <h3 className={m.capT}>{sc.k}</h3>
                  <p className={m.capD}>{sc.d}</p>
                </div>
              ))}
            </div>
          </div>

          <ol className={m.rail} aria-label="A morning's catch">
            {SCENES.map((sc) => (
              <li key={sc.t} className={m.stop} data-stop>
                <span className={m.bar} aria-hidden><i className={m.fill} data-fill /><i className={m.dot} /></span>
                <span className={m.time}>{sc.t}</span>
                <span className={m.label}>{sc.k}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
