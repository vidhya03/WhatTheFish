"use client";
// Floating glass navbar for whichever app this link belongs to. One pill holds it all:
// the logo (where the preloader lands it), the app's badge, the app's tabs (or, signed
// out, the landing page's sections with a scroll-spy), the live dot and the account or
// the sign-in button.
//
// Motion: once the logo lands, the glass unrolls out from behind it and the pieces drop
// in; the active pill stretches between tabs like a drop of liquid (leading edge first);
// a ghost pill follows the pointer; labels roll up letter by letter; light follows the
// cursor across the glass and a thread of blue runs round its rim; the bar narrows and
// shows scroll progress once you scroll, slips away when you scroll down and returns
// when you scroll up. The sign-in button is magnetic.
//
// There are no links between the apps. On phones the tabs become a bottom dock and the
// sections a drop-down menu.

import { ArrowRight, LogOut, RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SharkLogo } from "@/components/brand/SharkLogo";
import { resetDemo } from "@/lib/db";
import { cx } from "@/lib/format";
import { gsap, reduced, ScrollTrigger } from "@/lib/gsap";
import { customer, fisherman } from "@/lib/pipeline";
import { toast, useMe, useQuery } from "@/lib/store";
import { useIntro } from "./AppShell";
import { appFor, setTab, useTab, type Section } from "./apps";
import { useRoutePath } from "./route";
import { getLenis, scrollToEl, scrollToTop } from "./SmoothScroll";
import { TLink, useGo } from "./Transition";
import s from "./header.module.css";

const useIso = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const vars = (v: Record<string, string | number>) => v as React.CSSProperties;
const HOLD_MS = 1400; // how long a click-to-scroll keeps the bar in view and the scroll-spy still

/** A label whose letters roll up, one after another, into a copy of themselves on hover. */
function Roll({ text }: { text: string }) {
  return (
    <span className={s.roll} aria-hidden>
      {Array.from(text).map((c, i) => {
        const ch = c === " " ? " " : c;
        return <span key={i} className={s.rc} style={vars({ "--i": i })}><span>{ch}</span><span>{ch}</span></span>;
      })}
    </span>
  );
}

// ------------------------------------------------------------ the liquid pill
// The pill's two edges travel separately: the leading edge darts ahead, the trailing
// edge catches up, and the pill squashes and springs back as it lands.
type Edges = { l: number; r: number; tl: number; tr: number; on: boolean };
const edgesOf = new WeakMap<HTMLElement, Edges>();

function glide(pill: HTMLElement, link: HTMLElement | undefined, animate: boolean, delay = 0) {
  let edge = edgesOf.get(pill);
  if (!edge) { edge = { l: 0, r: 0, tl: 0, tr: 0, on: false }; edgesOf.set(pill, edge); }
  const e = edge;
  const draw = () => gsap.set(pill, { x: e.l, width: Math.max(0, e.r - e.l) });

  if (!link) {
    if (e.on) gsap.to(pill, { opacity: 0, scale: 0.7, duration: animate ? 0.4 : 0, ease: "power2.out", overwrite: "auto" });
    e.on = false;
    return;
  }
  const l = link.offsetLeft, r = l + link.offsetWidth;
  if (!e.on || !animate) {
    gsap.killTweensOf(e);
    e.l = e.tl = l; e.r = e.tr = r;
    draw();
    if (!e.on) {
      e.on = true;
      gsap.fromTo(pill, { opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1, duration: animate ? 0.8 : 0, delay: animate ? delay : 0, ease: "back.out(1.8)", overwrite: "auto" });
    }
    return;
  }
  if (l === e.tl && r === e.tr) return;
  const right = l > e.tl;
  e.tl = l; e.tr = r;
  const lead = { duration: 0.42, ease: "power3.out" };
  const trail = { duration: 0.85, ease: "expo.out", delay: 0.06 };
  gsap.to(e, { r, ...(right ? lead : trail), onUpdate: draw, overwrite: "auto" });
  gsap.to(e, { l, ...(right ? trail : lead), onUpdate: draw, overwrite: "auto" });
  gsap.timeline()
    .to(pill, { scaleY: 0.8, duration: 0.14, ease: "power2.out", overwrite: "auto" })
    .to(pill, { scaleY: 1, duration: 0.9, ease: "elastic.out(1, 0.4)" });
}

export function Header() {
  const { introDone } = useIntro();
  const path = useRoutePath();
  const app = appFor(path);
  const go = useGo();
  const bar = useRef<HTMLElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const prog = useRef<HTMLSpanElement>(null);
  const nav = useRef<HTMLElement>(null);
  const dock = useRef<HTMLElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const menuEl = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [away, setAway] = useState(false);
  const scrolledRef = useRef(false);
  const awayRef = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [menu, setMenu] = useState(false);
  const [spy, setSpy] = useState(0);
  const hold = useRef(0);
  const entered = useRef(false);
  const introAt = useRef(0);
  const ghostOn = useRef(false);

  const [tab] = useTab(app.key);
  const role = app.key === "customer" || app.key === "fisherman" ? app.key : null;
  const [me, setMe] = useMe(role ?? "customer");
  const who = useQuery(() => (!role || !me ? null : role === "customer" ? customer(me) : fisherman(me)), [role, me]);
  const signedIn = !!role && !!me && !!who;
  const onApp = path.replace(/\/$/, "") === app.root;
  const tabs = app.signIn && !signedIn ? [] : app.tabs;
  const sections: Section[] = app.signIn && !signedIn && onApp ? app.sections ?? [] : [];
  const mode = tabs.length ? "tabs" : "sections";
  const items: { key: string; label: string }[] = tabs.length ? tabs : sections;
  const active = mode === "tabs" ? (onApp ? tabs.findIndex((t) => t.key === tab) : -1) : sections.length ? spy : -1;
  const atSignIn = sections.length > 0 && spy === -1;
  const activeRef = useRef(active);
  activeRef.current = active;

  // ---------------------------------------------------------- arrival
  // The glass unrolls out of the logo once the preloader has landed it, then the pieces
  // drop in out of a blur. Only the pieces replay when the tabs change (sign in or out).
  useIso(() => {
    const b = bar.current, sh = shell.current;
    if (!introDone || !b || !sh) return;
    const pieces = b.querySelectorAll<HTMLElement>("[data-in]");
    const glass = sh.querySelector<HTMLElement>("[data-glass]");
    if (reduced()) { gsap.set([...pieces, glass], { opacity: 1 }); entered.current = true; return; }
    const tl = gsap.timeline();
    let at = 0;
    if (!entered.current && glass) {
      entered.current = true;
      introAt.current = performance.now();
      const logo = sh.querySelector<HTMLElement>("[data-nav-logo]");
      const a = sh.getBoundingClientRect(), lr = logo?.getBoundingClientRect();
      const keep = lr ? Math.max(0, a.right - lr.right - 22) : a.width * 0.85;
      tl.fromTo(glass, { clipPath: `inset(0px ${keep}px 0px 0px round 999px)`, opacity: 1 },
        { clipPath: "inset(0px 0px 0px 0px round 999px)", duration: 1.35, ease: "expo.inOut", clearProps: "clipPath" }, 0);
      at = 0.4;
    }
    tl.fromTo(pieces, { y: -16, opacity: 0, filter: "blur(8px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.9, stagger: 0.05, ease: "expo.out", clearProps: "filter", overwrite: "auto" }, at);
    const arrow = b.querySelector("[data-arrow]");
    if (arrow) tl.fromTo(arrow, { rotate: -180, scale: 0 }, { rotate: 0, scale: 1, duration: 0.9, ease: "back.out(1.6)" }, at + 0.3);
    if (dock.current) gsap.fromTo(dock.current, { y: 120 }, { y: 0, duration: 1, ease: "expo.out", delay: 0.2 });
  }, [introDone, app.key, items.length, signedIn]);

  // ---------------------------------------------------------- the active pill (desktop nav and phone dock)
  useIso(() => {
    if (!introDone) return;
    const animate = !reduced();
    const arriving = performance.now() - introAt.current < 600;
    for (const box of [nav.current, dock.current]) {
      const pill = box?.querySelector<HTMLElement>("[data-pill]");
      if (!box || !pill) continue;
      glide(pill, box.querySelectorAll<HTMLElement>("[data-tab]")[active], animate, arriving ? 0.95 : 0.1);
    }
  }, [active, introDone, items.length, mode]);

  // keep the pill on its tab when fonts load, the window resizes or the dock appears
  useEffect(() => {
    const boxes = [nav.current, dock.current].filter((b): b is HTMLElement => !!b);
    if (!boxes.length || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      for (const box of boxes) {
        const pill = box.querySelector<HTMLElement>("[data-pill]");
        const link = box.querySelectorAll<HTMLElement>("[data-tab]")[activeRef.current];
        if (pill && link && edgesOf.get(pill)?.on) glide(pill, link, false);
      }
    });
    boxes.forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [introDone, items.length, mode]);

  // ---------------------------------------------------------- scrolling: narrow, progress, hide and return
  // Runs on every scrolled frame, so it never reads layout: the page height is measured
  // only when the page resizes, and React only hears about it when a value flips.
  useEffect(() => {
    const now = () => getLenis()?.scroll ?? window.scrollY;
    let last = now(), max = 1, vh = window.innerHeight, p = "";
    const measure = () => { vh = window.innerHeight; max = document.documentElement.scrollHeight - vh; };
    const on = () => {
      const y = now();
      const sc = y > 12;
      if (sc !== scrolledRef.current) { scrolledRef.current = sc; setScrolled(sc); }
      const np = max > 0 ? Math.min(1, Math.max(0, y / max)).toFixed(3) : "0";
      if (np !== p) { p = np; prog.current && (prog.current.style.transform = `scaleX(${np})`); } // on the bar itself: a custom property on the shell would restyle every nav letter each frame
      let aw = awayRef.current;
      if (performance.now() < hold.current || y < vh * 0.5) { aw = false; last = y; }
      else if (Math.abs(y - last) > 6) { aw = y > last; last = y; }
      if (aw !== awayRef.current) { awayRef.current = aw; setAway(aw); }
    };
    measure(); on();
    const ro = new ResizeObserver(() => { measure(); on(); });
    ro.observe(document.body);
    window.addEventListener("resize", measure);
    const l = getLenis();
    if (l) l.on("scroll", on); else window.addEventListener("scroll", on, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); if (l) l.off("scroll", on); else window.removeEventListener("scroll", on); };
  }, [introDone]);

  // ---------------------------------------------------------- scroll-spy for the signed-out sections
  // Where each section starts is measured once per layout change (resize, a pin being
  // added); scrolling only compares the scroll position against those numbers.
  useEffect(() => {
    if (!sections.length) return;
    const marks: [string | null, number][] = [...sections.map((x, i) => [x.target, i] as [string | null, number]), ["signin", -1]];
    let tops: [number, number][] = [], vh = window.innerHeight, cur = NaN;
    const now = () => getLenis()?.scroll ?? window.scrollY;
    const measure = () => {
      vh = window.innerHeight;
      const y = now();
      tops = marks.flatMap(([id, i]) => {
        const el = id ? document.getElementById(id) : null;
        return el ? [[el.getBoundingClientRect().top + y, i] as [number, number]] : [];
      });
    };
    const on = () => {
      if (performance.now() < hold.current) return;
      const line = now() + vh * 0.42;
      let best = 0, top = -Infinity;
      for (const [t, i] of tops) if (t <= line && t > top) { top = t; best = i; }
      if (best !== cur) { cur = best; setSpy(best); }
    };
    const remeasure = () => { measure(); on(); };
    remeasure();
    const ro = new ResizeObserver(remeasure);
    ro.observe(document.body);
    ScrollTrigger.addEventListener("refresh", remeasure);
    window.addEventListener("resize", remeasure);
    const l = getLenis();
    if (l) l.on("scroll", on); else window.addEventListener("scroll", on, { passive: true });
    return () => {
      ro.disconnect(); ScrollTrigger.removeEventListener("refresh", remeasure); window.removeEventListener("resize", remeasure);
      if (l) l.off("scroll", on); else window.removeEventListener("scroll", on);
    };
  }, [app.key, sections.length, introDone]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------- phone menu
  useIso(() => {
    const m = menuEl.current;
    if (!m) return;
    const shut = "inset(0% 0% 100% 0% round 28px)";
    if (menu) {
      gsap.fromTo(m, { clipPath: shut }, { clipPath: "inset(0% 0% 0% 0% round 28px)", duration: 0.8, ease: "expo.out", overwrite: "auto" });
      gsap.fromTo(m.querySelectorAll("[data-mi]"), { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.06, ease: "expo.out", delay: 0.08, overwrite: "auto" });
    } else if (m.style.clipPath) {
      gsap.to(m, { clipPath: shut, duration: 0.5, ease: "expo.inOut", overwrite: "auto" });
    }
  }, [menu]);
  useEffect(() => { setMenu(false); }, [path, signedIn]);

  // close the menu or the reset popover on a click outside the bar, or on Escape
  useEffect(() => {
    if (!menu && !confirm) return;
    const down = (e: PointerEvent) => { if (!shell.current?.contains(e.target as Node)) { setMenu(false); setConfirm(false); } };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setConfirm(false); } };
    document.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); window.removeEventListener("keydown", key); };
  }, [menu, confirm]);

  // ---------------------------------------------------------- actions
  const holdBar = () => { hold.current = performance.now() + HOLD_MS; awayRef.current = false; setAway(false); setMenu(false); };
  const pick = (key: string) => {
    if (onApp) setTab(app.key, key);
    else { setTab(app.key, key, false); go(app.root); }
  };
  const toSection = (i: number) => {
    const sec = sections[i];
    if (!sec) return;
    holdBar();
    setSpy(i);
    if (!sec.target) scrollToTop(false);
    else scrollToEl(document.getElementById(sec.target), -96);
  };
  const toSignIn = (e: React.MouseEvent) => {
    const el = document.getElementById("signin");
    if (!el) return;
    e.preventDefault();
    holdBar();
    if (sections.length) setSpy(-1);
    scrollToEl(el, -90);
  };
  const doReset = () => { resetDemo(); setConfirm(false); toast("Demo reset: fresh sample data in every open tab"); };

  // ---------------------------------------------------------- pointer effects
  const light = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = shell.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const g = el.firstElementChild as HTMLElement; // the glass: only its ::after reads these, so set them there and leave the nav letters alone
    g.style.setProperty("--mx", `${e.clientX - r.left}px`);
    g.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const hoverLink = (e: React.PointerEvent<HTMLElement>) => {
    const g = ghost.current, t = e.currentTarget;
    if (!g || e.pointerType !== "mouse" || reduced()) return;
    if (!ghostOn.current) {
      ghostOn.current = true;
      gsap.set(g, { x: t.offsetLeft, width: t.offsetWidth });
      gsap.fromTo(g, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out", overwrite: "auto" });
    } else gsap.to(g, { x: t.offsetLeft, width: t.offsetWidth, duration: 0.55, ease: "expo.out", overwrite: "auto" });
  };
  const leaveNav = () => {
    ghostOn.current = false;
    if (ghost.current) gsap.to(ghost.current, { opacity: 0, scale: 0.9, duration: 0.35, ease: "power2.out", overwrite: "auto" });
  };
  const pull = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || reduced()) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    gsap.to(el, { x: dx * 0.2, y: dy * 0.35, duration: 0.5, ease: "power3.out", overwrite: "auto" });
    const a = el.querySelector("[data-arrow]");
    if (a) gsap.to(a, { x: dx * 0.12, y: dy * 0.25, duration: 0.5, ease: "power3.out", overwrite: "auto" });
  };
  const release = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    gsap.to([el, el.querySelector("[data-arrow]")].filter(Boolean), { x: 0, y: 0, duration: 1, ease: "elastic.out(1, 0.35)", overwrite: "auto" });
  };
  // hovering the logo sends a ripple through the letters and the hook wriggles
  const wave = () => {
    const root = shell.current?.querySelector("[data-nav-logo]");
    const chars = root?.querySelectorAll("[data-ch]");
    if (!root || !chars?.length || reduced() || gsap.isTweening(chars[0])) return;
    gsap.to(chars, { keyframes: { y: [0, -6, 0], easeEach: "power2.inOut" }, duration: 0.5, stagger: 0.035 });
    const q = root.querySelector("[data-q]");
    if (q) gsap.to(q, { keyframes: { rotate: [0, -22, 14, -6, 0] }, duration: 0.9, delay: 0.3, transformOrigin: "50% 80%", ease: "power1.inOut" });
  };

  const hide = away && !menu && !confirm;

  return (
    <>
      <header ref={bar} className={cx(s.bar, introDone && s.ready, scrolled && s.scrolled, hide && s.away)} data-app={app.key}>
        <div ref={shell} className={s.shell} onPointerMove={light}>
          <span className={s.glass} data-glass aria-hidden><span ref={prog} className={s.progress} /></span>

          <div className={s.start}>
            <TLink href={app.root} className={s.brand} aria-label={`WhatTheFish ${app.badge ?? ""}`} data-cursor="Home" onPointerEnter={wave}>
              <span data-nav-logo className={s.logoBox} style={{ opacity: introDone ? 1 : 0 }}><SharkLogo className={s.shark} swim="hover" label={null} /></span>
            </TLink>
            {app.badge && <span className={s.badge} data-in>{app.badge}</span>}
          </div>

          {items.length > 0 ? (
            <nav ref={nav} className={s.nav} aria-label={`${app.label} ${mode}`} onPointerLeave={leaveNav}>
              <span ref={ghost} className={s.ghost} aria-hidden />
              <span className={s.pill} data-pill aria-hidden />
              {items.map((t, i) => (
                <button key={t.key} type="button" data-tab data-in aria-label={t.label} onPointerEnter={hoverLink}
                  onClick={() => (mode === "tabs" ? pick(t.key) : toSection(i))}
                  className={cx(s.link, i === active && s.on)}
                  aria-current={i === active ? (mode === "tabs" ? "page" : "location") : undefined}>
                  <span className={s.idx}>0{i + 1}</span><Roll text={t.label} />
                </button>
              ))}
            </nav>
          ) : <span className={s.nav} aria-hidden />}

          <div className={s.end}>
            <span className={s.live} data-in title="Changes sync live across your open tabs"><i />Live</span>
            {signedIn && (
              <div className={s.me} data-in>
                <span className={s.meAv}>{String(who!.name).slice(0, 1)}</span>
                <span className={s.meName}>{who!.name}</span>
                <button className={s.meOut} onClick={() => { setMe(null); setTab(app.key, app.tabs[0].key); toast("Signed out"); }} aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>
              </div>
            )}
            {app.signIn && !signedIn && (
              <a href="#signin" className={s.cta} data-in data-here={atSignIn || undefined} aria-label="Sign in"
                onClick={toSignIn} onPointerMove={pull} onPointerLeave={release}>
                <span className={s.ctaLabel}><Roll text="Sign in" /></span>
                <span className={s.ctaArrow} data-arrow><ArrowRight size={17} strokeWidth={2.4} /><ArrowRight size={17} strokeWidth={2.4} /></span>
              </a>
            )}
            {(app.key === "operator" || app.key === "hub") && (
              <div className={s.resetWrap} data-in>
                <button className={cx("icon-btn", s.reset)} onClick={() => setConfirm((c) => !c)} aria-label="Reset demo" aria-expanded={confirm} data-cursor="Reset"><RotateCcw size={17} /></button>
                {confirm && (
                  <div className={s.pop} role="dialog" aria-label="Reset the demo">
                    <p className="h4">Reset the demo?</p>
                    <p className="small muted">Every open tab, in all three apps, goes back to this morning&apos;s sample data.</p>
                    <div className="row" style={{ marginTop: 12 }}>
                      <button className="btn sm dark" onClick={doReset}>Reset</button>
                      <button className="btn sm ghost" onClick={() => setConfirm(false)}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {sections.length > 0 && (
              <button type="button" className={cx(s.menuBtn, menu && s.menuBtnOn)} data-in onClick={() => setMenu((m) => !m)}
                aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"}><i /><i /></button>
            )}
          </div>

          {sections.length > 0 && (
            <div ref={menuEl} className={cx(s.menu, menu && s.menuOpen)} inert={!menu}>
              {sections.map((t, i) => (
                <button key={t.key} type="button" data-mi className={cx(s.menuLink, i === active && s.on)} onClick={() => toSection(i)}>
                  <span className={s.menuIdx}>0{i + 1}</span><span>{t.label}</span>
                </button>
              ))}
              <a href="#signin" data-mi className={s.menuCta} onClick={toSignIn}>Sign in <ArrowRight size={18} /></a>
            </div>
          )}
        </div>
      </header>

      {tabs.length > 0 && (
        <nav ref={dock} className={s.dock} aria-label={`${app.label} sections`} style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
          <span className={s.dockPill} data-pill aria-hidden />
          {tabs.map((t, i) => {
            const I = t.icon;
            return (
              <button key={t.key} type="button" data-tab onClick={() => pick(t.key)} className={cx(s.dockLink, i === active && s.on)}>
                <I size={19} strokeWidth={2} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}
