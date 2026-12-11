"use client";
// Demo hub: the three separate apps, each with its own link. Nothing else
// links them together; open each in its own browser tab and they stay in sync
// through the one graph that lives in this browser.

import dynamic from "next/dynamic";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { HASH, routeHref, useRoutePath } from "@/components/system/route";
import { TLink } from "@/components/system/Transition";
import { Photo, Video } from "@/components/ui/Media";
import { CountUp, Reveal, SplitTitle, Tilt } from "@/components/ui/motion";
import { asset } from "@/lib/db";
import { rupee } from "@/lib/format";
import { CREDITS, SCENE, VIDEO } from "@/lib/media";
import { stats } from "@/lib/pipeline";
import { useQuery } from "@/lib/store";
import s from "./hub.module.css";

const APPS = [
  { href: "/customer", n: "01", title: "Customer", who: "The public shop", line: "Today's catch with real product photos, smart offers, a fair auction, every payment method, printed receipts and a QR that traces each pack to its boat.", media: "bowl" as const },
  { href: "/fisherman", n: "02", title: "Fisherman", who: "The boat's phone app", line: "Start a GPS trip, come back certified, post the catch with a freshness scan, and get paid the same day with the auction bonus.", media: "net" as const },
  { href: "/operator", n: "03", title: "Operator", who: "The admin console", line: "Live board, notifications, the auction, cleaning and packing labels, dispatch, paying boats, one-hop recalls and the graph explorer.", media: "harbour" as const },
];

// The shareable single-file build routes by hash (#customer, #fisherman,
// #operator, #trace-PACK-...), so this one page stands in for every route.
// Each app loads only when its hash is opened.
const Customer = dynamic(() => import("./customer/page"), { ssr: false });
const Fisherman = dynamic(() => import("./fisherman/page"), { ssr: false });
const Operator = dynamic(() => import("./operator/page"), { ssr: false });
const Trace = dynamic(() => import("./trace/page"), { ssr: false });

export default function Root() {
  return HASH ? <HashRoot /> : <Hub />;
}

function HashRoot() {
  const path = useRoutePath();
  if (path === "/customer") return <Customer />;
  if (path === "/fisherman") return <Fisherman />;
  if (path === "/operator") return <Operator />;
  if (path === "/trace") return <Trace />;
  return <Hub />;
}

function Hub() {
  const st = useQuery(stats);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className={s.page}>
      <section className="wrap">
        <div className={s.head}>
          <p className="eyebrow">WhatTheFish · live demo · Chennai ECR</p>
          <SplitTitle className={s.title} delay={0.15}>Three apps. One live catch.</SplitTitle>
          <p className="lead">Each app has its own link and its own screens. Open them in separate tabs, post a catch as the fisherman, order it as the customer, close it as the operator, and watch every tab update instantly.</p>
          {st && (
            <div className={s.kpis}>
              <span><b><CountUp value={st.atSea} /></b> at sea</span>
              <span><b><CountUp value={st.catches} /></b> catches traced</span>
              <span><b><CountUp value={st.packs} /></b> packs</span>
              <span><b><CountUp value={st.toFishermen} format={(n) => rupee(n)} /></b> paid to boats</span>
            </div>
          )}
        </div>

        <Reveal className={s.apps}>
          {APPS.map((a) => (
            <Tilt key={a.href} className={s.app} max={4} data-r>
              <div className={s.media} aria-hidden>
                {a.media === "bowl" && <Video video={VIDEO.bowl} className={s.fill} />}
                {a.media === "net" && <Video video={VIDEO.netThrow} className={s.fill} />}
                {a.media === "harbour" && <Photo src={SCENE.harbour} className={s.fill} />}
              </div>
              <div className={s.shade} aria-hidden />
              <TLink href={a.href} className={s.cover} aria-label={`Open the ${a.title} app`} data-cursor="Open" />
              <div className={s.body}>
                <div className={s.top}>
                  <span className={s.n}>{a.n}</span>
                  <span className={s.who}>{a.who}</span>
                </div>
                <div>
                  <h2 className={s.appTitle}>{a.title}</h2>
                  <p className={s.line}>{a.line}</p>
                </div>
                <div className={s.links}>
                  <code className={s.url}>{HASH ? routeHref(a.href) : origin.replace(/^https?:\/\//, "") + asset(a.href)}</code>
                  <div className="row" style={{ gap: 8 }}>
                    {!HASH && <a className={s.newTab} href={asset(a.href)} target="_blank" rel="noreferrer" aria-label={`Open ${a.title} in a new tab`} title="Open in a new tab"><ExternalLink size={16} /></a>}
                    <TLink href={a.href} className="btn light">Open <ArrowUpRight size={16} /></TLink>
                  </div>
                </div>
              </div>
            </Tilt>
          ))}
        </Reveal>
      </section>

      <footer className={s.footer}>
        <div className="wrap">
          <div className={s.footBig}><Logo layout="inline" label={false} /></div>
          <div className={s.footGrid}>
            <div>
              <p className="eyebrow plain" style={{ color: "rgba(242,239,230,.7)" }}>About this demo</p>
              <p className="small">Real ECR kuppams. Boats, people, prices and payments are sample data; GPS, notifications, payments and delivery are simulated. The graph runs in your browser (RelateDB, WebAssembly). Built on the open-source WhatTheFish project (Apache-2.0).</p>
            </div>
            <div>
              <p className="eyebrow plain" style={{ color: "rgba(242,239,230,.7)" }}>Photo and video credits</p>
              <ul className={s.credits}>
                {CREDITS.map((c) => (
                  <li key={c.what}><a href={c.source} target="_blank" rel="noreferrer">{c.what}</a> · {c.author} · {c.license}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
