"use client";
import { useTick } from "@/lib/store";

/**
 * Re-renders only itself every `ms`: a ticking clock inside a big screen updates
 * on its own, instead of re-rendering the whole screen once a second.
 */
export function Live({ ms = 1000, children }: { ms?: number; children: () => React.ReactNode }) {
  useTick(ms);
  return <>{children()}</>;
}
