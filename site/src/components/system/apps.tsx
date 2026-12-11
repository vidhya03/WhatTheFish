"use client";
// Three separate apps share this site, each at its own link with its own header:
//   /customer  (and /trace, the QR journey page)  - the public shop
//   /fisherman                                     - the boat's app
//   /operator                                      - the admin console
// "/" is only a small hub that lists the three links for the demo.
// Inside an app, the header tabs switch sections of that app's single page.

import { Anchor, Boxes, ClipboardList, Fish, Gauge, Gavel, HandCoins, Network, Package, ShieldAlert, SlidersHorizontal, Wallet, type LucideIcon } from "lucide-react";
import { useCallback, useSyncExternalStore } from "react";
import { scrollToTop } from "./SmoothScroll";

export type AppKey = "customer" | "fisherman" | "operator" | "hub";
export type Tab = { key: string; label: string; icon: LucideIcon };
/** Signed out, the header links to sections of the landing page instead (target: element id; null = the top). */
export type Section = { key: string; label: string; target: string | null };
export type AppDef = { key: AppKey; root: string; label: string; badge?: string; tabs: Tab[]; sections?: Section[]; signIn: boolean };

export const APPS: Record<AppKey, AppDef> = {
  customer: {
    key: "customer", root: "/customer", label: "Customer", signIn: true,
    sections: [
      { key: "top", label: "Home", target: null },
      { key: "pull", label: "The idea", target: "pull" },
      { key: "how", label: "How it works", target: "how" },
      { key: "catch", label: "Today's catch", target: "catch" },
    ],
    tabs: [
      { key: "today", label: "Today's catch", icon: Fish },
      { key: "orders", label: "My orders", icon: Package },
      { key: "prefs", label: "My fish", icon: SlidersHorizontal },
    ],
  },
  fisherman: {
    key: "fisherman", root: "/fisherman", label: "Fisherman", badge: "Fisherman app", signIn: true,
    sections: [
      { key: "top", label: "Home", target: null },
      { key: "how", label: "How it works", target: "how" },
    ],
    tabs: [
      { key: "trip", label: "Today", icon: Anchor },
      { key: "catches", label: "My catches", icon: ClipboardList },
      { key: "earnings", label: "Earnings", icon: Wallet },
    ],
  },
  operator: {
    key: "operator", root: "/operator", label: "Operator", badge: "Console", signIn: false,
    tabs: [
      { key: "board", label: "Board", icon: Gauge },
      { key: "orders", label: "Orders", icon: Gavel },
      { key: "packing", label: "Packing", icon: Boxes },
      { key: "payouts", label: "Payouts", icon: HandCoins },
      { key: "recall", label: "Recall", icon: ShieldAlert },
      { key: "graph", label: "Graph", icon: Network },
    ],
  },
  hub: { key: "hub", root: "/", label: "WhatTheFish", badge: "Demo hub", tabs: [], signIn: false },
};

export function appFor(path: string): AppDef {
  if (path.startsWith("/customer") || path.startsWith("/trace")) return APPS.customer;
  if (path.startsWith("/fisherman")) return APPS.fisherman;
  if (path.startsWith("/operator")) return APPS.operator;
  return APPS.hub;
}

// ------------------------------------------------------------ the open tab of each app (per browser tab)
const listeners = new Set<() => void>();
const KEY = (a: AppKey) => "wtf.tab." + a;
const memTab: Partial<Record<AppKey, string>> = {};
const read = (a: AppKey) => { try { return sessionStorage.getItem(KEY(a)); } catch { return memTab[a] ?? null; } };

export function setTab(app: AppKey, tab: string, scroll = true) {
  memTab[app] = tab;
  try { sessionStorage.setItem(KEY(app), tab); } catch { /* ignore */ }
  listeners.forEach((l) => l());
  if (scroll) scrollToTop(false);
}

/** The app's open tab; the first tab until one is picked. */
export function useTab(app: AppKey): [string, (t: string) => void] {
  const first = APPS[app].tabs[0]?.key ?? "";
  const tab = useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => read(app) ?? first,
    () => first,
  );
  const set = useCallback((t: string) => setTab(app, t), [app]);
  return [APPS[app].tabs.some((t) => t.key === tab) ? tab : first, set];
}
