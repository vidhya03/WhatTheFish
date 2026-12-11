"use client";
// What the boat has been paid: a running total, every payout as a printed slip
// (fixed rate per whole kilo + half of whatever the auction added), and the
// money still on its way for catches that are sold but not yet settled.

import { Hourglass, Printer as PrinterIcon } from "lucide-react";
import { useRef, useState } from "react";
import { scrollToEl } from "@/components/system/SmoothScroll";
import { FishPhoto } from "@/components/ui/FishArt";
import { Barcode, Printer, RDash, RRow, RRule } from "@/components/ui/Printer";
import { CountUp, Reveal } from "@/components/ui/motion";
import { dateTime, kg, rupee } from "@/lib/format";
import { catches, payoutQuote, payoutsFor, speciesList } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import type { Fisher } from "./parts";
import s from "./fisherman.module.css";

export function EarningsTab({ f }: { f: Fisher }) {
  const pays = useQuery(() => payoutsFor(f.id), [f.id]) ?? [];
  const pending = useQuery(() => catches().filter((c) => c.fid === f.id && !c.settled && ["offered", "allocated", "packed"].includes(c.status))
    .map((c) => ({ c, quote: payoutQuote(c.id) })), [f.id]) ?? [];
  const keyOf = useQuery(() => new Map(speciesList().map((x) => [x.english, x.key]))) ?? new Map<string, string>();
  const [sel, setSel] = useState<string | null>(null);
  const printerRef = useRef<HTMLDivElement>(null);
  // on phones the printer sits under the list: bring it into view when a slip is tapped
  const pick = (id: string) => { setSel(id); if (window.matchMedia("(max-width: 960px)").matches) scrollToEl(printerRef.current, -90); };
  const cur = pays.find((p) => p.id === sel) ?? pays[0];
  const total = pays.reduce((a, p) => a + (p.amount || 0), 0);
  const bonus = pays.reduce((a, p) => a + (p.bonus || 0), 0);

  return (
    <div className="stack" style={{ "--gap": "28px" } as React.CSSProperties}>
      <header className={s.tabHead}>
        <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
          <p className="eyebrow">{f.boatName} · UPI payouts</p>
          <h1 className="display">Earnings</h1>
        </div>
      </header>

      <div className={s.earnGrid}>
        <div className="stack" style={{ "--gap": "20px", alignContent: "start" } as React.CSSProperties}>
          <div className={s.total}>
            <span className={s.totalLabel}>Paid to {f.name}</span>
            <b className={s.totalNum}><CountUp value={total} format={(n) => rupee(n)} /></b>
            <div className={s.totalRow}>
              <span>{pays.length} payout{pays.length === 1 ? "" : "s"}</span>
              <span>{rupee(bonus)} from auctions</span>
              <span>Same-day UPI</span>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3 className="h3">Payout slips</h3><span className="end small muted">Tap to print</span></div>
            {pays.length === 0 && <p className="empty">No payouts yet. A catch is paid once it is cleaned and packed.</p>}
            <Reveal className={s.slips}>
              {pays.map((p) => (
                <button key={p.id} type="button" data-r className={`${s.slip} ${cur?.id === p.id ? s.slipOn : ""}`} onClick={() => pick(p.id)}>
                  <FishPhoto skey={keyOf.get(p.species)} alt="" className={s.slipImg} />
                  <span className={s.slipMain}><b>{p.species}</b><span className="small muted">{dateTime(p.at)} · {p.ref}</span></span>
                  <span className={s.slipAmt}>{rupee(p.amount)}</span>
                  <PrinterIcon size={16} className={s.slipIcon} />
                </button>
              ))}
            </Reveal>
          </div>

          <div className="card">
            <div className="card-head"><Hourglass size={18} /><h3 className="h3">On its way</h3><span className="end small muted">Paid after packing</span></div>
            {pending.length === 0 && <p className="small muted">Nothing waiting. Every sold catch has been paid.</p>}
            <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
              {pending.map(({ c, quote }) => (
                <div key={c.id} className={s.pend}>
                  <FishPhoto skey={c.skey} alt={c.species} className={s.pendImg} />
                  <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
                    <b>{c.species} · {kg(c.raw)}</b>
                    <span className="small muted">{kg(quote.raw)} × {rupee(quote.rate)}/kg = {rupee(quote.baseAmount)}{quote.bonus ? ` + ${rupee(quote.bonus)} auction bonus` : ""}</span>
                    <span className={`badge ${c.status === "offered" ? "blue dot pulse" : "fresh"}`} style={{ justifySelf: "start" }}>{c.status === "offered" ? "Open for orders" : c.status === "packed" ? "Packed · payout next" : "Sold · packing"}</span>
                  </div>
                  <b className={s.pendAmt}>{rupee(quote.amount)}{c.status === "offered" ? "+" : ""}</b>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={s.printerCol} ref={printerRef}>
          {cur ? (
            <Printer key={cur.id} brand="WTF·PAYOUT" copyText={cur.ref} copyLabel="Copy UPI ref"
              stamp={{ text: "Settled", sub: "UPI · same day", tone: "fresh" }}
              status={{ print: { t: "Printing your slip…" }, done: { t: "Paid to your UPI", s: `${dateTime(cur.at)}` } }}>
              <div className={s.slipPaper}>
                <p className={s.slipBrand}>WHATTHEFISH</p>
                <p className={s.slipSub}>Fisherman payout slip</p>
                <RDash />
                <div className={s.slipHero}><span>Amount paid</span><b>{rupee(cur.amount)}</b><span>to {f.name}&apos;s UPI</span></div>
                <RDash />
                <RRow l="Fisherman" r={f.name} />
                <RRow l="Boat" r={`${f.boatName} · ${f.boat}`} />
                <RRow l="Catch" r={`${cur.species}`} />
                <RRow l="Date" r={dateTime(cur.at)} dim />
                <RDash />
                <RRow l={`${kg(cur.raw)} × ${rupee(cur.rate)}/kg`} r={rupee(cur.base)} />
                <RRow l="Auction bonus (50% share)" r={cur.bonus ? rupee(cur.bonus) : "₹0"} accent={!!cur.bonus} />
                <RRule />
                <RRow l="PAID" r={rupee(cur.amount)} strong />
                <RRow l="UPI ref" r={cur.ref} dim />
                <RRow l="Payout" r={cur.id} dim />
                <RDash />
                <Barcode seed={cur.id} />
                <p className={s.slipThanks}>Thank you for the catch</p>
              </div>
            </Printer>
          ) : (
            <div className="empty">Your first payout slip prints here.</div>
          )}
        </div>
      </div>
    </div>
  );
}
