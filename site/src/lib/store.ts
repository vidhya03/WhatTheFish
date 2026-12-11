"use client";
// React glue for the in-browser graph: re-run queries whenever any write lands
// (in this tab or another), keep who is logged in per role, and show toasts.

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { commit, getVersion, isReady, subscribe } from "./db";

export const useVersion = () => useSyncExternalStore(subscribe, getVersion, () => 0);

/** Runs `fn` against the graph and re-runs it after every change. Returns undefined until the engine is ready. */
export function useQuery<T>(fn: () => T, deps: unknown[] = []): T | undefined {
  const v = useVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (isReady() ? safe(fn) : undefined), [v, ...deps]);
}
function safe<T>(fn: () => T): T | undefined {
  try { return fn(); } catch (e) { console.error(e); return undefined; }
}

/** Run a group of writes, then re-render every screen once. Errors become a toast. */
export function act<T>(fn: () => T, success?: string): T | undefined {
  try {
    const r = fn();
    commit();
    if (success) toast(success);
    return r;
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), "error");
    commit();
    return undefined;
  }
}

// ------------------------------------------------------------ who is logged in (per role, per browser)
type Role = "fisherman" | "customer";
const sessionListeners = new Set<() => void>();
const KEY = (r: Role) => "wtf.me." + r;
// Kept in memory too, for viewers whose browser refuses storage.
const memMe: Partial<Record<Role, string | null>> = {};
export function useMe(role: Role): [string | null, (id: string | null) => void] {
  const get = useCallback(() => { try { return localStorage.getItem(KEY(role)); } catch { return memMe[role] ?? null; } }, [role]);
  const me = useSyncExternalStore(
    (l) => { sessionListeners.add(l); window.addEventListener("storage", l); return () => { sessionListeners.delete(l); window.removeEventListener("storage", l); }; },
    get,
    () => null,
  );
  const set = useCallback((id: string | null) => {
    memMe[role] = id;
    try { if (id) localStorage.setItem(KEY(role), id); else localStorage.removeItem(KEY(role)); } catch { /* ignore */ }
    sessionListeners.forEach((l) => l());
  }, [role]);
  return [me, set];
}

// ------------------------------------------------------------ toasts
export type Toast = { id: number; msg: string; kind: "ok" | "error" | "info" };
let toasts: Toast[] = [];
let tid = 0;
const toastListeners = new Set<() => void>();
export function toast(msg: string, kind: Toast["kind"] = "ok") {
  const t = { id: ++tid, msg, kind };
  toasts = [...toasts, t].slice(-4);
  toastListeners.forEach((l) => l());
  setTimeout(() => dismissToast(t.id), kind === "error" ? 5200 : 3400);
}
export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  toastListeners.forEach((l) => l());
}
export const useToasts = () => useSyncExternalStore((l) => { toastListeners.add(l); return () => { toastListeners.delete(l); }; }, () => toasts, () => toasts);

/** Re-render every `ms` so relative times ("4 min ago") stay fresh. */
export function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}
