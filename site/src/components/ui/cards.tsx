"use client";
// Creative card shapes used across the app:
//  - IdCard: login cards. Fishermen get a laminated fishing licence, customers a
//    membership card. Both tilt toward the pointer with a holographic sheen.
//  - Ticket: a boarding-pass style card with a perforated tear line and a stub.
//  - FishTag: a market tag with a punched hole and string, for catches.

import { Anchor, ArrowUpRight } from "lucide-react";
import { Hook } from "@/components/brand/Logo";
import { Tilt } from "./motion";
import s from "./cards.module.css";

export function IdCard({ kind, name, line1, line2, code, chips, onClick, active, index = 0 }: {
  kind: "fisherman" | "customer"; name: string; line1: string; line2?: string; code: string; chips?: string[]; onClick: () => void; active?: boolean; index?: number;
}) {
  const tones = kind === "fisherman" ? [s.tBlue, s.tInk, s.tDeep, s.tCoral] : [s.tBone, s.tPaper, s.tBlueSoft];
  return (
    <Tilt className={`${s.id} ${tones[index % tones.length]} ${active ? s.active : ""}`} data-r data-cursor="Log in">
      <button className={s.idBtn} onClick={onClick} aria-label={`Log in as ${name}`}>
        <span className={s.sheen} aria-hidden />
        <span className={s.idTop}>
          <span className={s.idKind}>{kind === "fisherman" ? <><Anchor size={12} /> Fishing licence</> : <>WTF member</>}</span>
          <span className={s.idChip} aria-hidden><Hook /></span>
        </span>
        <span className={s.idName}>{name}</span>
        <span className={s.idLines}>
          <span>{line1}</span>
          {line2 && <span>{line2}</span>}
        </span>
        {chips && chips.length > 0 && <span className={s.idChips}>{chips.slice(0, 3).map((c) => <span key={c}>{c}</span>)}</span>}
        <span className={s.idFoot}>
          <span className={s.idCode}>{code}</span>
          <span className={s.idGo}>Log in <ArrowUpRight size={14} /></span>
        </span>
        <svg className={s.idWaves} viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden>
          <path d="M0 30 Q 37 14 75 30 T 150 30 T 225 30 T 300 30" />
          <path d="M0 44 Q 37 28 75 44 T 150 44 T 225 44 T 300 44" />
        </svg>
      </button>
    </Tilt>
  );
}

/** Boarding-pass card: main body, perforated tear line, stub. */
export function Ticket({ children, stub, tone = "paper", className, live }: { children: React.ReactNode; stub?: React.ReactNode; tone?: "paper" | "blue" | "ink"; className?: string; live?: boolean }) {
  return (
    <div className={`${s.ticket} ${s["k_" + tone]} ${live ? s.live : ""} ${className ?? ""}`} data-r>
      <div className={s.tMain}>{children}</div>
      {stub && <><div className={s.tPerf} aria-hidden /><div className={s.tStub}>{stub}</div></>}
    </div>
  );
}

/** Market tag with a punched hole and a string. */
export function FishTag({ children, className, tone = "paper" }: { children: React.ReactNode; className?: string; tone?: "paper" | "blue" | "bad" }) {
  return (
    <div className={`${s.tag} ${s["g_" + tone]} ${className ?? ""}`} data-r>
      <span className={s.hole} aria-hidden />
      <svg className={s.string} viewBox="0 0 40 60" preserveAspectRatio="none" aria-hidden><path d="M20 58 C 8 40, 34 22, 18 2" vectorEffect="non-scaling-stroke" /></svg>
      {children}
    </div>
  );
}
