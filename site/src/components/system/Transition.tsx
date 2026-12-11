"use client";
// Page transitions: two curtains (ink, then blue) sweep up over the page with the
// hook mark and the destination's name, the route changes underneath, and the
// curtains carry on up and away.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Mark } from "@/components/brand/Logo";
import { gsap, reduced } from "@/lib/gsap";
import { HASH, hrefToHash, routeHref, useRoutePath } from "./route";
import { scrollToTop } from "./SmoothScroll";
import s from "./transition.module.css";

const NAMES: Record<string, string> = { "/": "Demo hub", "/fisherman": "Fisherman app", "/customer": "Today's catch", "/operator": "Operator console", "/trace": "The journey" };
const nameFor = (href: string) => NAMES["/" + (href.split(/[?#]/)[0].split("/")[1] || "")] ?? "WhatTheFish";

const Ctx = createContext<{ go: (href: string) => void }>({ go: () => {} });
export const useGo = () => useContext(Ctx).go;

export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = useRoutePath();
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const [label, setLabel] = useState("");

  const go = useCallback((href: string) => {
    const target = href.split(/[?#]/)[0].replace(/\/$/, "") || "/";
    if (target === (pathname.replace(/\/$/, "") || "/") && !href.includes("?")) { scrollToTop(false); return; }
    const nav = () => { if (HASH) location.hash = hrefToHash(href); else router.push(href); };
    if (reduced() || !root.current) { nav(); return; }
    setLabel(nameFor(href));
    pending.current = true;
    const el = root.current;
    const layers = el.querySelectorAll("[data-layer]");
    gsap.timeline()
      .set(el, { visibility: "visible" })
      .fromTo(layers, { yPercent: 100 }, { yPercent: 0, duration: 0.7, stagger: 0.09, ease: "expo.inOut" })
      .fromTo(el.querySelectorAll("[data-c]"), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: "power3.out" }, 0.4)
      .add(nav);
  }, [pathname, router]);

  useEffect(() => {
    if (!pending.current || !root.current) return;
    pending.current = false;
    scrollToTop(true);
    const el = root.current;
    gsap.timeline({ delay: 0.15 })
      .to(el.querySelectorAll("[data-c]"), { y: -30, opacity: 0, duration: 0.35, stagger: 0.04, ease: "power2.in" })
      .to([...el.querySelectorAll("[data-layer]")].reverse(), { yPercent: -100, duration: 0.8, stagger: 0.08, ease: "expo.inOut" }, 0.15)
      .set(el, { visibility: "hidden" });
  }, [pathname]);

  return (
    <Ctx.Provider value={{ go }}>
      {children}
      <div ref={root} className={s.root} aria-hidden>
        <div className={`${s.layer} ${s.ink}`} data-layer />
        <div className={`${s.layer} ${s.blue}`} data-layer>
          <div className={s.center}>
            <span data-c><Mark size={64} className={s.mark} /></span>
            <span className={s.label} data-c>{label}</span>
          </div>
        </div>
      </div>
    </Ctx.Provider>
  );
}

/** A link that plays the page transition. */
export function TLink({ href, children, className, onClick, ...rest }: React.ComponentProps<typeof Link> & { href: string }) {
  const go = useGo();
  if (HASH) {
    const { prefetch: _p, replace: _r, scroll: _s, ...a } = rest as Record<string, unknown>; void _p; void _r; void _s;
    return (
      <a href={routeHref(href)} className={className} {...(a as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.button !== 0) return; e.preventDefault(); go(href); }}>
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      className={className}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(href);
      }}
    >
      {children}
    </Link>
  );
}
