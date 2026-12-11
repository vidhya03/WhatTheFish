// The WhatTheFish logo: an Anton wordmark whose question mark is a fishing hook,
// barb and all, with a bead for the dot. Two layouts share the same DOM, so the
// preloader can Flip the big stacked lock-up into the one-line navbar version.

import s from "./logo.module.css";

/** The hook-shaped question mark. Drawn upright (as a "?"); rotate 180° and it hangs from a line. */
export function Hook({ className, dot = true, line = false }: { className?: string; dot?: boolean; line?: boolean }) {
  return (
    <svg viewBox="0 0 64 120" className={className} aria-hidden fill="none">
      {line && <line x1="32" y1="96" x2="32" y2="400" stroke="currentColor" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />}
      {/* the bend of the hook makes the top of the question mark; the point and barb finish its left end */}
      <path d="M12 40 C12 14 52 10 52 36 C52 52 33 54 33 70 L33 80" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 44 L11 22 L22 38 Z" fill="currentColor" />
      {/* the eye of the hook, where the line ties on */}
      <circle cx="33" cy="88" r="6.5" stroke="currentColor" strokeWidth="5" />
      {dot && <circle data-dot cx="33" cy="110" r="8" fill="currentColor" />}
    </svg>
  );
}

const W = (t: string) => t.split("").map((c, i) => <span key={i} className={s.ch} data-ch>{c}</span>);

export function Logo({ layout = "inline", className = "", label = true }: { layout?: "inline" | "stacked"; className?: string; label?: boolean }) {
  return (
    <span className={`${s.logo} ${className}`} data-layout={layout} aria-label={label ? "WhatTheFish" : undefined} role={label ? "img" : undefined}>
      <span className={s.l1} data-l1>
        <span className={s.w} data-w="what">{W("WHAT")}</span>
        <span className={s.w} data-w="the">{W("THE")}</span>
      </span>
      <span className={s.l2} data-l2>
        <span className={s.w} data-w="fish">{W("FISH")}</span>
        <span className={s.q} data-q><Hook className={s.hook} /></span>
      </span>
    </span>
  );
}

/** Compact square mark: the hook in a disc. Used for the transition curtain and small spaces. */
export function Mark({ className = "", size = 40 }: { className?: string; size?: number }) {
  return (
    <span className={`${s.mark} ${className}`} style={{ width: size, height: size }} aria-hidden>
      <Hook className={s.markHook} />
    </span>
  );
}
