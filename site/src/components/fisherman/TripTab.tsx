"use client";
// The fisherman's day, as a state machine read from the graph:
//   no trip / closed / came back empty → "Going fishing"
//   at sea                             → live boarding pass, timer and GPS track
//   back, not certified                → certificate with the broken rule
//   back, certified, nothing landed    → certificate + post the catch
//   catch landed                       → the catch tag: posted (or rejected) and how it is selling

import { Anchor, Check, Minus, Navigation, Plus, Radio, Smartphone, Upload, Waves, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FishPhoto } from "@/components/ui/FishArt";
import { QR, Segmented } from "@/components/ui/bits";
import { Ticket } from "@/components/ui/cards";
import { Video } from "@/components/ui/Media";
import { TripMap } from "@/components/ui/TripMap";
import { GATE } from "@/lib/data";
import { dateTime, kg, rupee, time } from "@/lib/format";
import { gsap, reduced, useGSAP } from "@/lib/gsap";
import { VIDEO } from "@/lib/media";
import {
  closeTrip, computeYield, demoScan, finishTrip, land, latestTrip, offer, scanSave, speciesList, startTrip, tagNoCatch, tripView,
  type TripEnd, type TripView,
} from "@/lib/pipeline";
import { act, toast, useQuery, useTick } from "@/lib/store";
import { Live } from "@/components/ui/Live";
import { clock, Enter, LiveRing, simulatedTrack, Stamp, uploaded, type Fisher } from "./parts";
import { Posted } from "./PostedCatch";
import s from "./fisherman.module.css";

export function TripTab({ f }: { f: Fisher }) {
  const lt = useQuery(() => latestTrip(f.boat), [f.boat]);
  const trip = useQuery(() => (lt?.id ? tripView(lt.id) : null), [lt?.id, lt?.status, lt?.outcome]);

  let view: "idle" | "sea" | "cert" | "post" | "posted";
  if (!lt || lt.outcome === "closed" || lt.outcome === "no_catch") view = "idle";
  else if (lt.status === "at_sea") view = "sea";
  else if (lt.catchId) view = "posted";
  else if (lt.ok) view = "post";
  else view = "cert";

  return (
    <Enter key={view + (lt?.id ?? "")} className="stack" >
      {view === "idle" && <GoingFishing f={f} last={trip} lastOutcome={lt?.outcome} />}
      {view === "sea" && trip && <AtSea f={f} trip={trip} />}
      {view === "cert" && trip && (
        <div className={s.certOnly}>
          <Certificate trip={trip} />
          <div className="card stack">
            <p className="eyebrow plain">This trip can&apos;t sell fish</p>
            <h3 className="h2">Not certified</h3>
            <p className="muted">WhatTheFish only sells fish from a GPS-certified trip, so every pack can prove it came off your boat today. Close this trip and go out again.</p>
            <button className="btn dark" onClick={() => act(() => closeTrip(trip.id), "Trip closed")}>Close this trip</button>
          </div>
        </div>
      )}
      {view === "post" && trip && (
        <div className={s.postGrid}>
          <div className="stack" style={{ alignContent: "start" }}>
            <Certificate trip={trip} compact />
            <button className="btn ghost" onClick={() => act(() => tagNoCatch(trip.id), "Logged: came back with no catch")}>
              <Waves size={17} /> No catch today
            </button>
          </div>
          <PostCatch f={f} trip={trip} />
        </div>
      )}
      {view === "posted" && lt && <Posted tripId={lt.id} catchId={lt.catchId} />}
    </Enter>
  );
}

// ------------------------------------------------------------------ going fishing
function GoingFishing({ f, last, lastOutcome }: { f: Fisher; last?: TripView | null; lastOutcome?: string }) {
  const [gps, setGps] = useState<"phone" | "tag">("phone");
  const [blocked, setBlocked] = useState<string | null>(null);
  const go = () => act(() => startTrip(f.boat, gps), `Trip started · ${gps === "phone" ? "phone" : "boat tag"} GPS is logging`);
  const trySell = () => {
    try { land(f.boat, "grouper", 6, ""); }
    catch (e) { setBlocked(e instanceof Error ? e.message : String(e)); return; }
  };
  return (
    <>
      <section className={s.depart}>
        <Video video={VIDEO.dawn} className={s.departMedia} />
        <div className={s.departShade} aria-hidden />
        <div className={s.departBody}>
          <p className={s.kicker}><Anchor size={13} /> {f.boatName} · {f.kuppam}</p>
          <h2 className={s.departTitle}>Going fishing?</h2>
          <p className={s.departSub}>Start the trip before you push off. The GPS track is what lets this catch be sold, and what the customer sees on their pack.</p>
          <div className={s.departCtl}>
            <Segmented value={gps} onChange={setGps} options={[
              { value: "phone", label: <span className="row" style={{ gap: 6 }}><Smartphone size={14} /> Phone GPS</span> },
              { value: "tag", label: <span className="row" style={{ gap: 6 }}><Radio size={14} /> Boat tag</span> },
            ]} />
            <button className="btn light lg" onClick={go} data-cursor="Cast off"><Navigation size={18} /> Start the trip</button>
          </div>
          <div className={s.rules}>
            <span><Check size={13} /> At least 3 km out</span>
            <span><Check size={13} /> 2 to 18 hours at sea</span>
            <span><Check size={13} /> GPS on the whole way</span>
          </div>
        </div>
      </section>

      <div className={s.idleGrid}>
        <div className={`card ${s.blockCard}`}>
          <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
            <p className="eyebrow plain">Demo · break the rule</p>
            <h3 className="h2">Sell without a trip?</h3>
            <p className="muted small">Try to land 6 kg of grouper with no certified trip behind it. The graph refuses: the sale needs a GPS trip from this boat.</p>
            <div className="row"><button className="btn danger sm" onClick={trySell}>Try to sell 6 kg grouper</button>{blocked && <button className="link" onClick={() => setBlocked(null)}>Reset</button>}</div>
          </div>
          {blocked && (
            <div className={s.blockOut}>
              <Stamp text="Blocked" sub="No certified trip" tone="bad" />
              <p className="small" style={{ color: "var(--bad)" }}>{blocked}</p>
            </div>
          )}
        </div>
        <div className={`card ${s.lastCard}`}>
          <p className="eyebrow plain">Last trip</p>
          {last ? (
            <>
              <h3 className="h3">{lastOutcome === "no_catch" ? "Came back empty" : last.ok ? "Certified trip, catch sold" : "Trip closed"}</h3>
              <p className="small muted">{dateTime(last.dep)} → {time(last.ret)} · {last.km} km out · {last.hours} h at sea</p>
              <TripMap trip={last} height={150} />
            </>
          ) : <p className="muted small">No trips yet. Your first one starts above.</p>}
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ at sea
function AtSea({ f, trip }: { f: Fisher; trip: TripView }) {
  useTick(15000); // the track moves on by the minute; the seconds clock ticks on its own (<Live>)
  const dep = new Date(trip.dep).getTime();
  const el = Date.now() - dep;
  const minute = Math.floor(el / 60000);
  const track = useMemo(() => simulatedTrack(trip, el / 3600e3), [trip.id, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = (mode: TripEnd, msg: string) => {
    const r = act(() => finishTrip(trip.id, mode));
    if (!r) return;
    if (r.simulated) toast("Demo: a short trip is fast-forwarded to 5.5 h at sea", "info");
    toast(r.ok ? msg + " · trip certified" : msg + " · trip NOT certified", r.ok ? "ok" : "error");
  };
  return (
    <section className={s.sea}>
      <Video video={VIDEO.night} className={s.seaMedia} />
      <div className={s.seaShade} aria-hidden />
      <div className={s.seaInner}>
        <div className={s.seaTop}>
          <span className={s.livePill}><i /> At sea · GPS live</span>
        </div>
        <Ticket tone="ink" live className={s.pass} stub={
          <>
            <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
              <span className={s.passLabel}>Trip</span>
              <span className={s.passCode}>{trip.id}</span>
            </div>
            <div className={s.passQr}><QR text={trip.id} fg="#0a0d26" bg="#f2efe6" /></div>
            <span className={s.passLabel}>{trip.gps === "tag" ? "Boat GPS tag" : "Phone GPS"}</span>
          </>
        }>
          <div className={s.passHead}>
            <span className={s.passLabel}>Boarding pass · {trip.boatName}</span>
            <span className={s.passLabel}>{f.name}</span>
          </div>
          <div className={s.passRoute}>
            <div><span className={s.passLabel}>From</span><b>{trip.kuppam.split(" ")[0].slice(0, 3).toUpperCase()}</b><span className="small">{trip.kuppam}</span></div>
            <div className={s.passLine}><Waves size={18} /></div>
            <div style={{ textAlign: "right" }}><span className={s.passLabel}>To</span><b>BOB</b><span className="small">Bay of Bengal</span></div>
          </div>
          <div className={s.passStats}>
            <div><span className={s.passLabel}>Departed</span><b>{time(trip.dep)}</b></div>
            <div><span className={s.passLabel}>At sea</span><b className={s.timer}><Live>{() => clock(Date.now() - dep)}</Live></b></div>
            <div><span className={s.passLabel}>Out so far</span><b>{track.km} km</b></div>
          </div>
        </Ticket>

        <TripMap trip={track} live dark height={280} className={s.seaMap} />

        <div className={s.seaCtl}>
          <button className="btn light lg" onClick={() => end("real", "Back at shore")}><Anchor size={18} /> Back at shore</button>
          <div className={s.breakers}>
            <span className={s.passLabel}>Demo: end it breaking a rule</span>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn on-blue sm" onClick={() => end("long", "Back after 26 h")}>Stayed out 26 h</button>
              <button className="btn on-blue sm" onClick={() => end("short", "Back from 1.6 km")}>Only 1.6 km out</button>
              <button className="btn on-blue sm" onClick={() => end("nocatch", "Back, nets empty")}>Came back empty</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ certificate
function Certificate({ trip, compact = false }: { trip: TripView; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const rules = [
    { ok: trip.km >= 3, v: `${trip.km} km out`, rule: "At least 3 km from shore" },
    { ok: trip.hours >= 2 && trip.hours <= 18, v: `${trip.hours} h at sea`, rule: "Between 2 and 18 hours" },
    { ok: !!trip.gps, v: trip.gps === "tag" ? "Boat GPS tag" : "Phone GPS", rule: "Tracked the whole way" },
  ];
  useGSAP(() => {
    if (reduced()) return;
    gsap.from(ref.current!.querySelectorAll("[data-rule]"), { x: -16, opacity: 0, duration: 0.6, stagger: 0.12, ease: "expo.out", delay: 0.5 });
  }, { scope: ref });
  return (
    <div ref={ref} className={`card ${s.cert} ${trip.ok ? "" : s.certBad}`}>
      <div className={s.certHead}>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <p className="eyebrow plain">Trip certificate · {trip.id}</p>
          <h3 className={compact ? "h2" : "h1"}>{trip.boatName}</h3>
          <p className="small muted">{dateTime(trip.dep)} → {time(trip.ret)} · from {trip.kuppam}</p>
        </div>
        <Stamp text={trip.ok ? "Certified" : "Not certified"} sub={trip.ok ? "GPS trip verified" : "Rule broken"} tone={trip.ok ? "fresh" : "bad"} />
      </div>
      <TripMap trip={trip} height={compact ? 170 : 230} />
      <ul className={s.ruleList}>
        {rules.map((r) => (
          <li key={r.rule} data-rule className={r.ok ? s.ruleOk : s.ruleBad}>
            <span className={s.ruleIcon}>{r.ok ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}</span>
            <span className={s.ruleText}><b>{r.v}</b><span>{r.rule}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ post the catch
function PostCatch({ f, trip }: { f: Fisher; trip: TripView }) {
  const species = useQuery(speciesList) ?? [];
  const [sp, setSp] = useState("grouper");
  const [weight, setWeight] = useState(10);
  const [score, setScore] = useState(96);
  const [photo, setPhoto] = useState<string | null>(null);
  const [scanKey, setScanKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const cur = species.find((x) => x.key === sp);
  const scan = demoScan(sp, score);
  const fillet = cur ? Math.round(weight * (1 - cur.wastage) * 100) / 100 : 0;
  const est = cur ? Math.round(weight * cur.boat_rate) : 0;

  const pickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files?.[0];
    if (!fl) return;
    setPhoto(URL.createObjectURL(fl));
    setScanKey((k) => k + 1);
  };
  const post = () => {
    if (!cur || weight <= 0) return;
    setBusy(true);
    setScanKey((k) => k + 1);
    window.setTimeout(() => {
      const r = act(() => {
        const id = land(f.boat, sp, weight, trip.id);
        const res = scanSave(id, scan);
        if (!res.accepted) return { id, ok: false, n: 0 };
        const offers = offer(id);
        computeYield(id);
        return { id, ok: true, n: offers.length };
      });
      setBusy(false);
      if (!r) return;
      if (photo) uploaded.set(r.id, photo);
      toast(r.ok ? `Posted · ${r.n} customers notified` : `Freshness ${score}: below ${GATE}, the catch is rejected`, r.ok ? "ok" : "error");
    }, reduced() ? 0 : 1300);
  };

  return (
    <div className={`card ${s.post}`}>
      <div className="card-head">
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <p className="eyebrow plain">Step 2 · land and scan</p>
          <h3 className="h1">Post the <span className="serif">catch</span></h3>
        </div>
      </div>

      <p className="label">What did you catch?</p>
      <div className={s.species}>
        {species.map((x) => (
          <button key={x.key} type="button" className={`${s.sp} ${x.key === sp ? s.spOn : ""}`} onClick={() => { setSp(x.key); setScanKey((k) => k + 1); }} aria-pressed={x.key === sp}>
            <FishPhoto skey={x.key} alt="" className={s.spImg} />
            <span className={s.spName}>{x.english}</span>
            <span className={s.spRate}>{rupee(x.boat_rate)}/kg to you</span>
          </button>
        ))}
      </div>

      <div className={s.postRow}>
        <div className="field">
          <span className="label">Whole weight</span>
          <div className={s.stepper}>
            <button type="button" aria-label="Less" onClick={() => setWeight((w) => Math.max(0.5, Math.round((w - 0.5) * 10) / 10))}><Minus size={18} /></button>
            <input className={s.stepIn} type="number" inputMode="decimal" min={0.5} step={0.5} value={weight}
              onChange={(e) => setWeight(Math.max(0, Math.min(500, Number(e.target.value) || 0)))} aria-label="Weight in kilos" />
            <span className={s.stepUnit}>kg</span>
            <button type="button" aria-label="More" onClick={() => setWeight((w) => Math.round((w + 0.5) * 10) / 10)}><Plus size={18} /></button>
          </div>
          <div className="row" style={{ gap: 6 }}>{[5, 10, 20, 40].map((n) => <button key={n} type="button" className={`chip ${s.qChip}`} onClick={() => setWeight(n)}>{n} kg</button>)}</div>
        </div>
        <div className={s.estimate}>
          <div><span className="label">Boneless</span><b>{kg(fillet)}</b></div>
          <div><span className="label">Portions</span><b>{Math.floor(fillet / 0.5)}</b></div>
          <div><span className="label">Paid to you</span><b>{rupee(est)}+</b></div>
        </div>
      </div>

      <div className={s.scanGrid}>
        <div className={s.scanFrame}>
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo} alt="Your catch" className={s.scanImg} />
            : <FishPhoto skey={sp} alt={cur?.english} className={s.scanImg} />}
          <span key={scanKey} className={`${s.beam} ${busy ? s.beamBusy : ""}`} aria-hidden />
          <span className={s.scanCorners} aria-hidden />
          <span className={s.scanTag}>{photo ? "Your photo" : "Sample photo · add yours"}</span>
          <button type="button" className={`btn light sm ${s.upload}`} onClick={() => file.current?.click()}><Upload size={15} /> {photo ? "Change photo" : "Add photo"}</button>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={pickPhoto} />
        </div>
        <div className={s.scanSide}>
          <div className="row" style={{ gap: 18, alignItems: "center" }}>
            <LiveRing score={score} />
            <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
              <span className="label">Freshness scan</span>
              <span className="small muted">Demo: set the score the scan returns. Below {GATE} the catch is rejected.</span>
            </div>
          </div>
          <input type="range" min={70} max={100} value={score} onChange={(e) => setScore(Number(e.target.value))} aria-label="Freshness score" className={s.range}
            style={{ "--p": `${((score - 70) / 30) * 100}%` } as React.CSSProperties} />
          <ul className={s.reasons}>{scan.reasons.map((r) => <li key={r}>{score >= GATE ? <Check size={13} /> : <X size={13} />}{r}</li>)}</ul>
        </div>
      </div>

      <button className={`btn lg block ${score >= GATE ? "" : "danger"}`} onClick={post} disabled={busy || weight <= 0}>
        {busy ? "Scanning…" : score >= GATE ? `Scan & post ${kg(weight)} ${cur?.english ?? ""}` : `Scan ${kg(weight)} (it will be rejected)`}
      </button>
    </div>
  );
}
