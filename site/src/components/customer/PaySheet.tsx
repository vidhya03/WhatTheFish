"use client";
// Pay for a pack (demo): UPI, card (with a live card preview), net banking, a
// wallet or cash on delivery. A short processing sequence plays, the payment is
// written to the graph, and the receipt prints right there in the sheet.

import { Banknote, Building2, Check, CreditCard, Lock, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Hook } from "@/components/brand/Logo";
import { Sheet } from "@/components/ui/Sheet";
import { PAY_METHODS, type PayKey } from "@/lib/data";
import { type Row } from "@/lib/db";
import { cx, kg, rupee } from "@/lib/format";
import { gsap, reduced } from "@/lib/gsap";
import { payPack } from "@/lib/pipeline";
import { act } from "@/lib/store";
import { Receipt } from "./Receipt";
import s from "./app.module.css";

const ICON: Record<PayKey, React.ReactNode> = { upi: <Smartphone size={18} />, card: <CreditCard size={18} />, netbanking: <Building2 size={18} />, wallet: <Wallet size={18} />, cod: <Banknote size={18} /> };
const BANKS = ["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Indian Bank", "Indian Overseas Bank", "Kotak Mahindra Bank"];
const WALLETS = ["WhatTheFish wallet · ₹2,400 balance", "Any prepaid wallet"];
const STEPS = ["Securing the connection", "Asking your bank", "Payment approved", "Writing it to the graph"];

const brandOf = (n: string) => (/^4/.test(n) ? "Visa" : /^5[1-5]/.test(n) ? "Mastercard" : /^6/.test(n) ? "RuPay" : /^3[47]/.test(n) ? "Amex" : "Card");
const groups = (n: string) => (n.replace(/\D/g, "").slice(0, 16).match(/.{1,4}/g) ?? []).join(" ");

export function PaySheet({ pack, name, onClose }: { pack: Row | null; name: string; onClose: () => void }) {
  const [method, setMethod] = useState<PayKey>("upi");
  const [phase, setPhase] = useState<"form" | "processing" | "done">("form");
  const [step, setStep] = useState(0);
  const [upi, setUpi] = useState("");
  const [card, setCard] = useState({ num: "", name: "", exp: "", cvv: "" });
  const [bank, setBank] = useState(BANKS[0]);
  const [wallet, setWallet] = useState(WALLETS[0]);
  const [err, setErr] = useState("");
  const [flip, setFlip] = useState(false);
  const ring = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!pack) return;
    setPhase("form"); setStep(0); setErr(""); setMethod("upi");
    setUpi(name.toLowerCase().replace(/\s+/g, "") + "@okaxis");
    setCard({ num: "4242 4242 4242 4242", name: name.toUpperCase(), exp: "08/29", cvv: "" });
  }, [pack, name]);

  useEffect(() => {
    if (phase !== "processing" || !ring.current || reduced()) return;
    const t = gsap.fromTo(ring.current, { attr: { "stroke-dashoffset": 283 } }, { attr: { "stroke-dashoffset": 0 }, duration: 1.6, ease: "power2.inOut" });
    return () => { t.kill(); };
  }, [phase]);

  if (!pack) return null;
  const amount = pack.amount as number;

  const detail = () => {
    if (method === "upi") return /^[\w.\-]{2,}@[a-z]{2,}$/i.test(upi.trim()) ? upi.trim() : null;
    if (method === "card") {
      const n = card.num.replace(/\D/g, "");
      if (n.length < 15 || !/^\d{2}\/\d{2}$/.test(card.exp) || card.cvv.length < 3) return null;
      return `${brandOf(n)} ···· ${n.slice(-4)}`;
    }
    if (method === "netbanking") return bank;
    if (method === "wallet") return wallet.split(" · ")[0];
    return "Pay the Porter rider";
  };
  const pay = () => {
    const d = detail();
    if (!d) { setErr(method === "upi" ? "Enter a UPI ID like name@bank" : "Check the card number, expiry (MM/YY) and CVV"); return; }
    setErr(""); setPhase("processing"); setStep(0);
    STEPS.forEach((_, i) => setTimeout(() => setStep(i + 1), 320 * (i + 1)));
    setTimeout(() => {
      act(() => payPack(pack.id, method, d), method === "cod" ? "Order confirmed: pay on delivery" : `Paid ${rupee(amount)}`);
      setPhase("done");
    }, 320 * STEPS.length + 260);
  };

  return (
    <Sheet open={!!pack} onClose={onClose} eyebrow={`Order ${pack.order} · ${kg(pack.qty)} ${pack.species}`} title={phase === "done" ? "Your receipt" : `Pay ${rupee(amount)}`} width={phase === "done" ? 520 : 620}>
      {phase === "form" && (
        <>
          <div className={s.methods} role="radiogroup" aria-label="Payment method">
            {PAY_METHODS.map((m) => (
              <button key={m.key} type="button" role="radio" aria-checked={method === m.key} className={cx(s.method, method === m.key && s.methodOn)} onClick={() => { setMethod(m.key); setErr(""); }}>
                <span className={s.methodIcon}>{ICON[m.key]}</span>
                <span className={s.methodLabel}>{m.label}</span>
                <span className={s.methodSub}>{m.sub}</span>
              </button>
            ))}
          </div>

          <div className={s.payForm} key={method}>
            {method === "upi" && (
              <div className="field">
                <span className="label">UPI ID</span>
                <input className="input" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" autoComplete="off" />
                <p className="small muted">A collect request goes to your UPI app. Approve it there (simulated in this demo).</p>
              </div>
            )}
            {method === "card" && (
              <div className={s.cardWrap}>
                <div className={cx(s.cc, flip && s.ccFlip)} aria-hidden>
                  <div className={s.ccFront}>
                    <span className={s.ccTop}><span className={s.ccChip} /><span className={s.ccBrand}>{brandOf(card.num.replace(/\D/g, ""))}</span></span>
                    <span className={s.ccNum}>{groups(card.num) || "•••• •••• •••• ••••"}</span>
                    <span className={s.ccRow}><span><small>Card holder</small>{card.name || "YOUR NAME"}</span><span><small>Expires</small>{card.exp || "MM/YY"}</span></span>
                    <Hook className={s.ccHook} dot={false} />
                  </div>
                  <div className={s.ccBack}>
                    <span className={s.ccStripe} />
                    <span className={s.ccCvv}><small>CVV</small>{card.cvv.replace(/./g, "•") || "•••"}</span>
                  </div>
                </div>
                <div className={s.ccFields}>
                  <div className="field"><span className="label">Card number</span>
                    <input className="input" inputMode="numeric" value={card.num} onChange={(e) => setCard({ ...card, num: groups(e.target.value) })} onFocus={() => setFlip(false)} /></div>
                  <div className="field"><span className="label">Name on card</span>
                    <input className="input" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value.toUpperCase() })} onFocus={() => setFlip(false)} /></div>
                  <div className={s.ccTwo}>
                    <div className="field"><span className="label">Expiry</span>
                      <input className="input" placeholder="MM/YY" value={card.exp} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 4); setCard({ ...card, exp: v.length > 2 ? v.slice(0, 2) + "/" + v.slice(2) : v }); }} onFocus={() => setFlip(false)} /></div>
                    <div className="field"><span className="label">CVV</span>
                      <input className="input" inputMode="numeric" type="password" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) })} onFocus={() => setFlip(true)} onBlur={() => setFlip(false)} /></div>
                  </div>
                </div>
              </div>
            )}
            {method === "netbanking" && (
              <div className="field">
                <span className="label">Your bank</span>
                <div className={s.banks}>
                  {BANKS.map((b) => <button key={b} type="button" className={cx(s.bank, bank === b && s.bankOn)} onClick={() => setBank(b)}>{b}</button>)}
                </div>
                <p className="small muted">You will be sent to your bank&apos;s page to approve (simulated).</p>
              </div>
            )}
            {method === "wallet" && (
              <div className="field">
                <span className="label">Wallet</span>
                <select className="input" value={wallet} onChange={(e) => setWallet(e.target.value)}>{WALLETS.map((x) => <option key={x}>{x}</option>)}</select>
              </div>
            )}
            {method === "cod" && (
              <div className={s.codNote}>
                <Banknote size={22} />
                <p className="small">Pay <b>{rupee(amount)}</b> in cash or UPI to the Porter rider when your pack arrives. Your order is confirmed right away.</p>
              </div>
            )}
          </div>

          {err && <p className="small err" style={{ marginTop: 10 }}>{err}</p>}
          <div className={s.sheetFoot}>
            <span className={s.secure}><Lock size={13} /> Demo payment · nothing is charged</span>
            <button className="btn dark lg" onClick={pay}>{method === "cod" ? "Confirm order" : `Pay ${rupee(amount)}`}</button>
          </div>
        </>
      )}

      {phase === "processing" && (
        <div className={s.proc}>
          <svg viewBox="0 0 100 100" className={s.procRing} aria-hidden>
            <circle cx="50" cy="50" r="45" fill="none" stroke="var(--line)" strokeWidth="5" />
            <circle ref={ring} cx="50" cy="50" r="45" fill="none" stroke="var(--blue)" strokeWidth="5" strokeLinecap="round" strokeDasharray="283" strokeDashoffset="283" transform="rotate(-90 50 50)" />
          </svg>
          <p className="h3">{method === "cod" ? "Confirming your order" : `Paying ${rupee(amount)}`}</p>
          <ul className={s.procSteps}>
            {STEPS.map((t, i) => <li key={t} className={cx(step > i && s.procDone)}><span>{step > i ? <Check size={12} strokeWidth={3} /> : i + 1}</span>{t}</li>)}
          </ul>
        </div>
      )}

      {phase === "done" && (
        <div className={s.done}>
          <Receipt pack={pack.id} delay={0.2} />
        </div>
      )}
    </Sheet>
  );
}
