"use client";
// Wraps every page: loads the in-browser graph behind the preloader, then runs
// smooth scrolling, page transitions, the custom cursor and toasts.

import { createContext, useContext, useEffect, useState } from "react";
import { Preloader } from "@/components/brand/Preloader";
import { loadDb } from "@/lib/db";
import { seed } from "@/lib/seed";
import { Cursor } from "./Cursor";
import { Header } from "./Header";
import { SmoothScroll } from "./SmoothScroll";
import { Toaster } from "./Toaster";
import { TransitionProvider } from "./Transition";

const Intro = createContext({ ready: false, introDone: false });
export const useIntro = () => useContext(Intro);

/**
 * Marks every section and footer that is scrolled out of view with data-offscreen,
 * which pauses its looping CSS animations (pulses, waves, bubbles, shines): nothing
 * keeps animating where nobody can see it. New sections (tab switches, sign-in)
 * are picked up as they mount.
 */
function useOffscreenPause(ready: boolean) {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!ready || !main || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => {
      for (const e of es) (e.target as HTMLElement).toggleAttribute("data-offscreen", !e.isIntersecting);
    }, { rootMargin: "120px 0px" });
    const seen = new WeakSet<Element>();
    const scan = () => main.querySelectorAll("section, footer").forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
    let raf = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(scan); });
    scan();
    mo.observe(main, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); };
  }, [ready]);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    loadDb(seed, setProgress).then(() => setReady(true)).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => { document.body.classList.toggle("loading", !introDone); }, [introDone]);
  useOffscreenPause(ready);

  return (
    <Intro.Provider value={{ ready, introDone }}>
      <TransitionProvider>
        <SmoothScroll paused={!introDone} />
        <Header />
        <main id="main">{ready ? children : null}</main>
        <Toaster />
        <Cursor />
      </TransitionProvider>
      {!introDone && <Preloader progress={progress} ready={ready} error={error} onDone={() => setIntroDone(true)} />}
      <div className="grain" aria-hidden />
    </Intro.Provider>
  );
}
