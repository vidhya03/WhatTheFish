"use client";
// The customer's receipt, printed on the thermal printer: order, price, what was
// saved under the customer's own limit, payment, the boat behind the fish, and a
// QR code that opens the pack's journey.

import { Logo } from "@/components/brand/Logo";
import { QR } from "@/components/ui/bits";
import { Barcode, Printer, RDash, RRow, RRule, type Stamp } from "@/components/ui/Printer";
import { routeHref } from "@/components/system/route";
import { dateTime, kg, rupee } from "@/lib/format";
import { payLabel, receiptFor } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import s from "./app.module.css";

/** Absolute link to a pack's journey page, for QR codes (works with path or hash routing). */
export function traceUrl(pack: string) {
  const h = routeHref("/trace?id=" + pack);
  if (typeof location === "undefined") return h;
  return h.startsWith("#") ? location.origin + location.pathname + h : location.origin + h;
}

export function Receipt({ pack, delay = 0.35 }: { pack: string; delay?: number }) {
  const r = useQuery(() => receiptFor(pack), [pack]);
  if (!r) return null;
  const cod = r.method === "cod" && !r.paid;
  const stamp: Stamp = r.refunded
    ? { text: "Refunded", sub: "no questions asked", tone: "bad" }
    : cod ? { text: "Confirmed", sub: "cash on delivery", tone: "blue" }
      : { text: "Paid", sub: payLabel(r.method), tone: "fresh" };
  const saved = r.limit && r.limit > r.price ? Math.round((r.limit - r.price) * r.qty) : 0;
  return (
    <Printer stamp={stamp} brand="WTF·RECEIPT" copyText={r.order} copyLabel="Copy order no." width={392} delay={delay}
      status={{ print: { t: "Printing your receipt…" }, done: { t: "Receipt ready", s: "Scan the QR to meet the boat behind your fish" } }}>
      <div className={s.rcHead}>
        <span className={s.rcLogo}><Logo layout="inline" label={false} /></span>
        <span>Boat to plate · Chennai</span>
        <span>{dateTime(r.paidAt)}</span>
      </div>
      <RDash />
      <RRow l="Order" r={r.order} />
      <RRow l="Pack" r={r.pack} dim />
      <RRow l="Member" r={`${r.customer} · ${r.area}`} dim />
      <RDash />
      <p className={s.rcItem}>{r.species}</p>
      <RRow l={`${kg(r.qty)} boneless × ${rupee(r.price)}/kg`} r={rupee(r.amount)} strong />
      <RRow l={r.priceMode === "auction" ? "Auction clearing price" : "Fixed price"} r={`${rupee(r.price)}/kg`} dim />
      {saved > 0 && <RRow l="Your limit" r={`${rupee(r.limit)}/kg`} dim />}
      {saved > 0 && <RRow l="You saved" r={rupee(saved)} accent />}
      <RRow l="Cleaning & delivery" r="Free" dim />
      <RRule />
      <RRow l="Total" r={rupee(r.amount)} strong />
      <RRow l={cod ? "To pay on delivery" : "Paid by"} r={`${payLabel(r.method)}${r.detail && !cod ? " · " + r.detail : ""}`} dim />
      <RRow l="Txn" r={r.txn ?? "—"} dim />
      <RDash />
      <RRow l="Boat" r={`${r.boat} · ${r.fisherman}`} dim />
      <RRow l="Landed at" r={r.kuppam} dim />
      <RRow l="Trip" r={`${r.km} km out · ${r.hours} h`} dim />
      <RRow l="Freshness" r={`${r.fr} / 100`} dim />
      <RDash />
      <div className={s.rcQr}>
        <QR text={traceUrl(r.pack)} className={s.rcQrCode} title="Scan to trace this pack" />
        <span>Scan to see the boat, the GPS trip and the freshness check behind this pack.</span>
      </div>
      <Barcode seed={r.order} />
      <p className={s.rcThanks}>Thank you</p>
    </Printer>
  );
}
