"use client";
// /fisherman: the boat's own app. Signed out it shows the licences to sign in
// with; signed in, the header tabs switch between today's trip, the logbook of
// catches and the earnings.

import { useTab } from "@/components/system/apps";
import { CatchesTab } from "@/components/fisherman/CatchesTab";
import { EarningsTab } from "@/components/fisherman/EarningsTab";
import { Enter, type Fisher } from "@/components/fisherman/parts";
import { SignedOut } from "@/components/fisherman/SignedOut";
import { TripTab } from "@/components/fisherman/TripTab";
import { fisherman, latestTrip } from "@/lib/pipeline";
import { useMe, useQuery } from "@/lib/store";
import s from "@/components/fisherman/fisherman.module.css";

export default function FishermanPage() {
  const [me, setMe] = useMe("fisherman");
  const [tab] = useTab("fisherman");
  const f = useQuery(() => (me ? (fisherman(me) as Fisher | undefined) ?? null : null), [me]);
  const lt = useQuery(() => (f ? latestTrip(f.boat) : null), [f?.boat]);
  if (!me || !f) return <SignedOut onPick={setMe} />;
  const atSea = lt?.status === "at_sea";

  return (
    <div className={`page ${s.app}`}>
      <div className="wrap stack" style={{ "--gap": "clamp(22px, 3vw, 36px)" } as React.CSSProperties}>
        <div className={s.hello}>
          <div className={s.helloMain}>
            <span className={s.helloAv}>{f.name.slice(0, 1)}</span>
            <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
              <span className={s.helloTamil}>Hello, {f.name}</span>
              <span className="small muted">{f.boatName} · {f.boat} · {f.kuppam} kuppam</span>
            </div>
          </div>
          <span className={`badge ${atSea ? "blue dot pulse" : "outline"}`}>{atSea ? "At sea · GPS live" : "In harbour"}</span>
        </div>
        <Enter key={tab}>
          {tab === "trip" && <TripTab f={f} />}
          {tab === "catches" && <CatchesTab f={f} />}
          {tab === "earnings" && <EarningsTab f={f} />}
        </Enter>
      </div>
    </div>
  );
}
