// RelateDB (compiled to WebAssembly) running in the page, plus three things the
// demo needs on top of it:
//  - every write is recorded, saved to localStorage and replayed on load, so the
//    demo survives a reload;
//  - writes are broadcast to other open tabs, so the fisherman, customer and
//    operator can each have their own tab and see each other's changes live;
//  - a version number that React components subscribe to, so screens re-query
//    after any change.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>;
export type GNode = { kind: "node"; id: string; labels: string[]; properties: Row };
export type GRel = { kind: "relationship"; id: string; type: string; start_node: string; end_node: string; properties: Row };

interface Engine {
  execute(query: string, params: string | null, options?: unknown): string;
  reset(): void;
}

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const asset = (p: string) => (p.startsWith("/") ? BASE + p : p);

const LOG_KEY = "wtf.log.v3";
const BASE_KEY = "wtf.base.v3";

let engine: Engine | null = null;
let loading: Promise<void> | null = null;
let log: { c: string; p: Row | null }[] = [];
let recording = false;
let version = 0;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
const tab = Math.random().toString(36).slice(2);
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let seeder: (() => void) | null = null;

// ------------------------------------------------------------ clock and ids
let clock: number | null = null;
/** Seed code sets a virtual time so the sample history has realistic timestamps. */
export const setClock = (ms: number | null) => { clock = ms; };
export const nowMs = () => clock ?? Date.now();
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 19) + "Z";
export const now = () => iso(nowMs());

let rng: (() => number) | null = null;
export function seedRandom(seed: number | null) {
  if (seed == null) { rng = null; return; }
  let s = seed >>> 0;
  rng = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rand = () => (rng ? rng() : Math.random());
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const rid = (prefix: string, n = 6) => prefix + "-" + Array.from({ length: n }, () => ALPHA[Math.floor(rand() * ALPHA.length)]).join("");

// ------------------------------------------------------------ queries
function run(c: string, p?: Row | null, opts?: unknown): Row[] {
  if (!engine) throw new Error("RelateDB is not ready yet");
  const r = JSON.parse(engine.execute(c, p ? JSON.stringify(p) : null, opts));
  if (r.error) throw new Error(typeof r.error === "string" ? r.error : JSON.stringify(r.error));
  return r.rows as Row[];
}

/** Read query. */
export const q = (c: string, p?: Row) => run(c, p);
export const q1 = (c: string, p?: Row) => run(c, p)[0];
/** Read-only query for the console: the engine refuses writes. */
export function qRead(c: string): { columns: string[]; rows: Row[] } {
  if (!engine) throw new Error("RelateDB is not ready yet");
  const r = JSON.parse(engine.execute(c, null, { readOnly: true }));
  if (r.error) throw new Error(typeof r.error === "string" ? r.error : JSON.stringify(r.error));
  return { columns: r.columns, rows: r.rows };
}

/** Write query: recorded, saved and shared with other tabs. */
export function w(c: string, p?: Row) {
  const rows = run(c, p ?? null);
  if (recording) {
    const entry = { c, p: p ?? null };
    log.push(entry);
    scheduleSave();
    channel?.postMessage({ t: "w", from: tab, e: entry });
  }
  return rows;
}

/** Call after a group of writes so screens re-render once. */
export function commit() {
  version++;
  listeners.forEach((l) => l());
}

export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getVersion = () => version;
export const isReady = () => !!engine;

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch { /* storage full or blocked: the demo still works in memory */ }
  }, 150);
}

/** The moment the sample history is built around: kept so a reload rebuilds the same history. */
export function seedBase(): number {
  try {
    const b = Number(localStorage.getItem(BASE_KEY));
    if (b) return b;
    const n = Date.now();
    localStorage.setItem(BASE_KEY, String(n));
    return n;
  } catch { return Date.now(); }
}

function rebuild() {
  if (!engine || !seeder) return;
  engine.reset();
  recording = false;
  seeder();
  for (const e of log) {
    try { run(e.c, e.p); } catch (err) { console.warn("Skipped a saved change that no longer applies", err); }
  }
  recording = true;
}

/** Back to the clean sample network, in this tab and every other open tab. */
export function resetDemo(broadcast = true) {
  log = [];
  try { localStorage.removeItem(LOG_KEY); localStorage.removeItem(BASE_KEY); } catch { /* ignore */ }
  rebuild();
  commit();
  if (broadcast) channel?.postMessage({ t: "reset", from: tab });
}

/** Load the engine's ES module through a module script tag (works without eval, in any sandbox). */
function loadModule(url: string): Promise<any> {
  const w = window as any;
  if (w.__relate) return Promise.resolve(w.__relate);
  return new Promise((resolve, reject) => {
    window.addEventListener("relate:ready", () => resolve(w.__relate), { once: true });
    const el = document.createElement("script");
    el.type = "module";
    el.src = url;
    el.onerror = () => reject(new Error("Couldn't load the database engine"));
    document.head.appendChild(el);
  });
}

/**
 * Load the engine (reporting download progress from 0 to 1), build the sample
 * network with `seed`, then replay this browser's saved changes.
 */
export function loadDb(seed: () => void, onProgress?: (f: number) => void): Promise<void> {
  seeder = seed;
  if (loading) {
    if (engine) onProgress?.(1);
    return loading;
  }
  loading = (async () => {
    const mod = await loadModule(BASE + "/relate/loader.js");
    const res = await fetch(BASE + "/relate/relate_bg.wasm");
    if (!res.ok) throw new Error(`Couldn't download the database engine (${res.status})`);
    const total = Number(res.headers.get("content-length")) || 9_506_040;
    let bytes: Uint8Array;
    if (res.body) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        onProgress?.(Math.min(0.98, got / total));
      }
      bytes = new Uint8Array(got);
      let o = 0;
      for (const c of chunks) { bytes.set(c, o); o += c.length; }
    } else {
      bytes = new Uint8Array(await res.arrayBuffer());
    }
    await mod.default({ module_or_path: bytes });
    engine = new mod.RelateDb() as Engine;
    try { log = JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch { log = []; }
    rebuild();
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("whatthefish");
      channel.onmessage = (ev) => {
        const m = ev.data;
        if (!m || m.from === tab) return;
        if (m.t === "w") {
          try { recording = false; run(m.e.c, m.e.p); log.push(m.e); } catch (err) { console.warn(err); } finally { recording = true; }
          scheduleSave();
          commit();
        } else if (m.t === "reset") {
          resetDemo(false);
        }
      };
    }
    onProgress?.(1);
    commit();
  })();
  loading.catch(() => { loading = null; });
  return loading;
}
