"use client";
// Where are we? Normally the URL path (/customer, /trace?id=...). In the
// single-file demo build (NEXT_PUBLIC_HASH_ROUTER=1, used for the shareable
// link) the same places live in the hash: #customer, #fisherman, #operator,
// #trace-PACK-AB12CD. Pages ask these hooks instead of next/navigation.

import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

export const HASH = process.env.NEXT_PUBLIC_HASH_ROUTER === "1";

const APPS = ["customer", "fisherman", "operator"];

export function parseHash(h: string): { path: string; id: string | null } {
  const x = decodeURIComponent(h.replace(/^#/, ""));
  if (x === "trace") return { path: "/trace", id: null };
  if (x.startsWith("trace-")) return { path: "/trace", id: x.slice(6) };
  if (APPS.includes(x)) return { path: "/" + x, id: null };
  return { path: "/", id: null };
}

/** "/trace?id=PACK-1" -> "trace-PACK-1", "/customer" -> "customer", "/" -> "" */
export function hrefToHash(href: string): string {
  const [p, q] = href.split("?");
  const path = p.replace(/\/$/, "") || "/";
  if (path === "/") return "";
  if (path === "/trace") {
    const id = new URLSearchParams(q || "").get("id");
    return id ? "trace-" + id : "trace";
  }
  return path.slice(1);
}

const subscribe = (l: () => void) => { window.addEventListener("hashchange", l); return () => window.removeEventListener("hashchange", l); };
const useHash = () => useSyncExternalStore(subscribe, () => location.hash, () => "");

/** The current app path, e.g. "/customer". */
export function useRoutePath(): string {
  if (HASH) return parseHash(useHash()).path; // eslint-disable-line react-hooks/rules-of-hooks
  return usePathname(); // eslint-disable-line react-hooks/rules-of-hooks
}

/** The `id` of /trace?id=... (wrap the caller in <Suspense> for the static export). */
export function useRouteId(): string | null {
  if (HASH) return parseHash(useHash()).id; // eslint-disable-line react-hooks/rules-of-hooks
  return useSearchParams().get("id"); // eslint-disable-line react-hooks/rules-of-hooks
}

/** A link target that works in both modes (for plain <a href> and QR codes). */
export function routeHref(href: string): string {
  if (!HASH) return (process.env.NEXT_PUBLIC_BASE_PATH || "") + href;
  const h = hrefToHash(href);
  return h ? "#" + h : "#";
}
