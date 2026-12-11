"use client";
// Every trip this boat has made, newest first: the catch it brought back (real
// product photo), the GPS facts, the freshness score, how much became boneless
// fillet and how it sold.

import { Check, Waves, X } from "lucide-react";
import { FishPhoto } from "@/components/ui/FishArt";
import { Photo } from "@/components/ui/Media";
import { CountUp, Reveal } from "@/components/ui/motion";
import { setTab } from "@/components/system/apps";
import { dateTime, kg, rupee } from "@/lib/format";
import { SCENE } from "@/lib/media";
import { allTrips, catches } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import type { Fisher } from "./parts";
import s from "./fisherman.module.css";

const STATUS: Record<string, [string, string]> = {
  landed: ["Landed", "outline"], scanned: ["Scanned", "outline"], rejected: ["Rejected", "bad"], offered: ["Open for orders", "blue dot pulse"],
  allocated: ["Sold", "fresh"], packed: ["Packed & shipping", "fresh"], unsold: ["Unsold", "amber"], recalled: ["Recalled", "bad"],
};

export function CatchesTab({ f }: { f: Fisher }) {
  const trips = useQuery(() => allTrips().filter((t) => t.boatId === f.boat), [f.boat]) ?? [];
  const cs = useQuery(() => catches().filter((c) => c.fid === f.id), [f.id]) ?? [];
  const byId = new Map(cs.map((c) => [c.id, c]));
  const certified = trips.filter((t) => t.ok).length;
  const landed = cs.reduce((a, c) => a + (c.raw || 0), 0);
  const sold = cs.filter((c) => ["allocated", "packed"].includes(c.status)).length;

  return (
    <div className="stack" style={{ "--gap": "28px" } as React.CSSProperties}>
      <header className={s.tabHead}>
        <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
          <p className="eyebrow">{f.boatName} · logbook</p>
          <h1 className="display">My <span className="serif">catches</span></h1>
        </div>
      </header>

      <div className={s.kpis}>
        <div><b><CountUp value={trips.length} /></b><span>Trips logged</span></div>
        <div><b><CountUp value={certified} /></b><span>GPS-certified</span></div>
        <div><b><CountUp value={landed} format={(n) => kg(Math.round(n * 10) / 10)} /></b><span>Fish landed</span></div>
        <div><b><CountUp value={sold} /></b><span>Catches sold</span></div>
      </div>

      {trips.length === 0 && <p className="empty">No trips yet. Start one from the Today tab.</p>}

      <Reveal className={s.logGrid}>
        {trips.map((t) => {
          const c = t.catchId ? byId.get(t.catchId) : undefined;
          const atSea = t.status === "at_sea";
          const empty = !t.catchId && !atSea;
          const [label, tone] = atSea ? ["At sea now", "blue dot pulse"] : c ? STATUS[c.status] ?? [c.status, "outline"] : t.outcome === "no_catch" ? ["Came back empty", "outline"] : t.ok ? ["No catch posted", "outline"] : ["Not certified", "bad"];
          return (
            <article key={t.id} className={s.log} data-r>
              <div className={s.logMedia}>
                {c ? <FishPhoto skey={c.skey} alt={c.species} className={s.logImg} />
                  : <Photo src={atSea ? SCENE.sunrise : SCENE.silhouette} alt="" className={s.logImg} />}
                <span className={s.logDate}>{dateTime(t.dep)}</span>
                <span className={`badge ${tone} ${s.logBadge}`}>{label}</span>
              </div>
              <div className={s.logBody}>
                <h3 className={s.logName}>{c ? c.species : atSea ? "Out at sea" : empty ? "No catch" : "—"}</h3>
                <div className={s.logFacts}>
                  <span>{atSea ? "GPS logging" : `${t.km} km · ${t.hours} h`}</span>
                  <span className={t.ok ? s.okTxt : atSea ? "" : s.badTxt}>{atSea ? <Waves size={13} /> : t.ok ? <Check size={13} /> : <X size={13} />} {atSea ? "Live" : t.ok ? "Certified" : "Not certified"}</span>
                  {c?.fr != null && <span className={c.fr >= 95 ? s.okTxt : c.fr >= 90 ? s.amberTxt : s.badTxt}>Freshness {c.fr}</span>}
                </div>
                {c && (
                  <div className={s.logMoney}>
                    <span>{kg(c.raw)} → {c.fillet ? kg(c.fillet) + " boneless" : "—"}</span>
                    <b>{c.clearing ? `${rupee(c.clearing)}/kg${c.priceMode === "auction" ? " · auction" : ""}` : c.status === "offered" ? `${c.bids} orders · ${kg(c.demand || 0)}` : "—"}</b>
                  </div>
                )}
                {c?.settled && <button className="link" onClick={() => setTab("fisherman", "earnings")}>Paid · see the slip</button>}
              </div>
            </article>
          );
        })}
      </Reveal>
    </div>
  );
}
