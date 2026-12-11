"use client";
// The operator console: one page, six tabs (picked in the header). Board,
// orders and the auction, packing and delivery, payouts to the boats, recall,
// and the graph explorer with a Cypher console.

import { useEffect, useRef } from "react";
import { Board } from "@/components/operator/Board";
import { GraphTab } from "@/components/operator/Graph";
import { Orders } from "@/components/operator/Orders";
import { Packing, Payouts, Recall } from "@/components/operator/Ops";
import { useTab } from "@/components/system/apps";
import { gsap, reduced } from "@/lib/gsap";

export default function OperatorPage() {
  const [tab] = useTab("operator");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced() || !box.current) return;
    gsap.fromTo(box.current, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: "expo.out", clearProps: "transform" }); // a leftover transform would break sticky and fixed children
  }, [tab]);
  const view = tab === "orders" ? <Orders /> : tab === "packing" ? <Packing /> : tab === "payouts" ? <Payouts /> : tab === "recall" ? <Recall /> : tab === "graph" ? <GraphTab /> : null;
  // The board opens on a full-bleed hero that runs up behind the floating header, so it lays out
  // its own column; every other tab sits in the usual one.
  return (
    <div className="page" style={{ paddingBottom: 140, ...(view ? null : { paddingTop: 0 }) }}>
      <div ref={box} key={tab} className={view ? "wrap" : undefined}>
        {view ?? <Board />}
      </div>
    </div>
  );
}
