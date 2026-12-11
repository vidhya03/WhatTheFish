"use client";
// /customer: the public shop. Signed out it is the landing page with the member
// sign-in; signed in, the header tabs switch between today's catch, orders and
// the customer's fish preferences.

import { useEffect, useRef } from "react";
import { Landing } from "@/components/customer/Landing";
import { Orders } from "@/components/customer/Orders";
import { Prefs } from "@/components/customer/Prefs";
import { Today } from "@/components/customer/Today";
import { setTab, useTab } from "@/components/system/apps";
import { scrollToTop } from "@/components/system/SmoothScroll";
import { gsap, reduced } from "@/lib/gsap";
import { customer } from "@/lib/pipeline";
import { toast, useMe, useQuery } from "@/lib/store";

export default function CustomerPage() {
  const [me, setMe] = useMe("customer");
  const who = useQuery(() => (me ? customer(me) : null), [me]);
  const [tab] = useTab("customer");

  if (!me || !who) {
    return (
      <Landing onPick={(id) => {
        setTab("customer", "today", false);
        setMe(id);
        scrollToTop(true);
        toast("Signed in. Welcome back!");
      }} />
    );
  }
  return (
    // Today opens on a full-bleed hero (like the landing page), so it runs up behind
    // the navbar and lays out its own .wrap for what follows.
    tab === "orders" || tab === "prefs" ? (
      <div className="page" style={{ paddingBottom: 140 }}>
        <div className="wrap">
          <TabIn key={tab + me}>{tab === "orders" ? <Orders me={me} /> : <Prefs me={me} />}</TabIn>
        </div>
      </div>
    ) : (
      <div className="page" style={{ paddingTop: 0, paddingBottom: 140 }}>
        <TabIn key={tab + me}><Today me={me} /></TabIn>
      </div>
    )
  );
}

/** Each tab rises in when it opens. */
function TabIn({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced() || !ref.current) return;
    gsap.fromTo(ref.current, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "expo.out", clearProps: "transform" });
  }, []);
  return <div ref={ref}>{children}</div>;
}
