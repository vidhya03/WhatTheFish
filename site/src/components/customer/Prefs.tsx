"use client";
// My fish: the customer tells us once what they eat, how much and the most
// they'll pay. When a boat lands one of these, they are ordered automatically
// and told on their channels in order. Saved to the graph as WANTS edges.

import { Check, Plus, Save } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Segmented, Switch } from "@/components/ui/bits";
import { FishPhoto } from "@/components/ui/FishArt";
import { Reveal } from "@/components/ui/motion";
import { CHANNELS, PACKS, STEP_MIN } from "@/lib/data";
import { cx, rupee } from "@/lib/format";
import { Flip, gsap, reduced, ScrollTrigger } from "@/lib/gsap";
import { customer, speciesList } from "@/lib/pipeline";
import { act, useQuery } from "@/lib/store";
import { savePrefs, type Want, wantsFor } from "./data";
import s from "./app.module.css";

type View = "all" | "mine" | "rest";
const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "All fish" },
  { value: "mine", label: "On my list" },
  { value: "rest", label: "Not yet" },
];

/** A number that rolls to its new value instead of jumping. */
function Tally({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLElement>(null);
  const from = useRef(value);
  const fmt = useRef(format);
  fmt.current = format;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = { v: from.current };
    from.current = value;
    if (reduced() || o.v === value) { el.textContent = fmt.current(value); return; }
    const t = gsap.to(o, { v: value, duration: 0.9, ease: "expo.out", onUpdate: () => { el.textContent = fmt.current(o.v); } });
    return () => { t.kill(); };
  }, [value]);
  return <b ref={ref} />;
}

export function Prefs({ me }: { me: string }) {
  const sp = useQuery(speciesList) ?? [];
  const who = useQuery(() => customer(me), [me]);
  const saved = useQuery(() => wantsFor(me), [me]);
  const [wants, setWants] = useState<Record<string, Want>>({});
  const [channels, setChannels] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [view, setView] = useState<View>("all");
  const gridWrap = useRef<HTMLDivElement>(null);
  const flip = useRef<Flip.FlipState | null>(null);

  useEffect(() => {
    if (!saved || !who || dirty) return;
    setWants(Object.fromEntries(saved.map((x) => [x.key, { ...x, anyp: !!x.anyp }])));
    setChannels(who.channels ?? []);
    setOpen(!!who.open);
  }, [saved, who, dirty]);

  const edit = (fn: () => void) => { fn(); setDirty(true); };
  const toggle = (key: string, base: number) => edit(() => setWants((w) => {
    const n = { ...w };
    if (n[key]) delete n[key];
    else n[key] = { key, qty: 1, max: Math.round((base * 1.25) / 10) * 10, anyp: false };
    return n;
  }));
  const patch = (key: string, v: Partial<Want>) => edit(() => setWants((w) => ({ ...w, [key]: { ...w[key], ...v } })));
  const save = () => {
    act(() => savePrefs(me, Object.values(wants), channels, open), "Preferences saved. We'll order these for you when they land.");
    setDirty(false);
  };
  const count = Object.keys(wants).length;
  const priced = useMemo(() => {
    const by = Object.fromEntries(sp.map((x) => [x.key, x.base_price]));
    const list = Object.values(wants);
    return {
      kg: list.reduce((a, w) => a + (PACKS[w.key] ? PACKS[w.key].sizes[0][0] : w.qty), 0),
      max: list.reduce((a, w) => a + (PACKS[w.key] ? PACKS[w.key].sizes[0][1] : w.qty * (w.anyp ? by[w.key] ?? 0 : Math.max(w.max, by[w.key] ?? 0))), 0),
      any: list.filter((w) => w.anyp && !PACKS[w.key]).length,
    };
  }, [wants, sp]);
  const totalKg = priced.kg, totalMax = priced.max, anyCount = priced.any;

  // Filtering slides the cards into their new places instead of snapping.
  const changeView = (v: View) => {
    const cards = gridWrap.current?.querySelectorAll("[data-fish]");
    if (cards && !reduced()) flip.current = Flip.getState(cards);
    setView(v);
  };
  useLayoutEffect(() => {
    const st = flip.current;
    flip.current = null;
    if (!st) return;
    Flip.from(st, {
      duration: 0.75, ease: "expo.out", absolute: true, scale: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.9, y: 0 }, { opacity: 1, scale: 1, duration: 0.6, ease: "expo.out" }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }, [view]);

  const qtys = useMemo(() => ["0.5", "1", "1.5", "2"].map((v) => ({ value: v, label: `${v} kg` })), []);

  useEffect(() => {
    const bar = document.querySelector<HTMLElement>("[data-savebar]");
    if (bar) gsap.to(bar, { y: dirty ? 0 : 140, opacity: dirty ? 1 : 0, duration: 0.6, ease: "expo.out" });
  }, [dirty]);

  return (
    <>
      <header className={s.pageHead}>
        <div className="stack" style={{ "--gap": "14px" } as React.CSSProperties}>
          <p className="eyebrow">My fish</p>
          <h1 className="display">My fish</h1>
          <p className="lead">Pick the fish you eat. When a boat lands one, we order it for you at your limit and tell you on your channels. You can always change or cancel an order.</p>
        </div>
        <div className={s.headStats}>
          <div><span className="big-num">{count}</span><span className="label">Fish picked</span></div>
          <div><span className="big-num">{channels.length}</span><span className="label">Channels</span></div>
        </div>
      </header>

      <section className={s.block}>
        <div className={s.prefHead}>
          <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
            <h2 className="h2">The fish I want</h2>
            <p className="muted small" style={{ maxWidth: 460 }}>Tap a fish to put it on your list. Set how much you want and the most you&apos;ll pay, and we buy it the moment a boat lands it.</p>
          </div>
          <div className={s.prefTally} aria-live="polite">
            <div><Tally value={count} format={(n) => String(Math.round(n))} /><span>Fish</span></div>
            <div><Tally value={totalKg} format={(n) => (Math.round(n * 10) / 10).toString()} /><span>kg a landing</span></div>
            <div><Tally value={totalMax} format={(n) => rupee(n) + (anyCount ? "+" : "")} /><span>Most per landing</span></div>
          </div>
        </div>
        <div className={s.prefBar}>
          <Segmented size="sm" value={view} onChange={changeView} options={VIEWS} />
          {count > 0 && <button type="button" className="link small" onClick={() => edit(() => setWants({}))}>Clear my list</button>}
        </div>
        {view === "mine" && count === 0 && <p className={cx("card", s.prefEmpty)}>Your list is empty. Switch to <b>All fish</b> and tap the ones you eat.</p>}
        <div ref={gridWrap}>
          <Reveal className={s.prefGrid} stagger={0.04}>
            {sp.map((x, i) => {
              const wnt = wants[x.key];
              const pk = PACKS[x.key];
              const shown = view === "all" || (view === "mine" ? !!wnt : !wnt);
              const top = Math.round((x.base_price * 1.8) / 10) * 10;
              const cur = wnt ? Math.max(wnt.max, x.base_price) : Math.round((x.base_price * 1.25) / 10) * 10;
              const over = (cur - x.base_price) / x.base_price;
              const fill = ((cur - x.base_price) / Math.max(1, top - x.base_price)) * 100;
              const hint = wnt?.anyp ? { t: "Always buy it", c: s.hintRoomy } : over < 0.12 ? { t: "Tight, may miss some", c: s.hintTight } : over < 0.4 ? { t: "Fair", c: s.hintFair } : { t: "Roomy", c: s.hintRoomy };
              return (
                <article key={x.key} className={cx(s.pref, wnt && s.prefOn)} data-r data-fish hidden={!shown}>
                  <button type="button" className={s.prefCover} onClick={() => toggle(x.key, x.base_price)} aria-pressed={!!wnt} aria-label={`${wnt ? "Remove" : "Add"} ${x.english}`}>
                    <FishPhoto skey={x.key} alt="" className={s.prefImg} sizes="(max-width: 600px) 92vw, 340px" />
                    <span className={s.prefScrim} />
                    <span className={s.prefIdx}>{wnt ? "On my list" : `No. ${String(i + 1).padStart(2, "0")}`}</span>
                    <span className={s.prefCheck}>{wnt ? <Check size={17} strokeWidth={3} /> : <Plus size={18} strokeWidth={2.5} />}</span>
                  </button>
                  <div className={s.prefBody}>
                    <div className={s.prefTitle}>
                      <span className={s.prefName}>{x.english}</span>
                      <span className={s.prefMeta}><i />{pk ? "Packs from " + rupee(pk.sizes[0][1]) : rupee(x.base_price) + "/kg today"}</span>
                    </div>
                    <div className={s.prefDrawer} inert={!wnt}>
                      <div>
                        {pk ? (
                          <div className={s.prefPanel}><p className={s.prefNote}>{pk.note}</p></div>
                        ) : (
                          <div className={s.prefPanel}>
                            <Segmented size="sm" value={String(wnt?.qty ?? 1)} onChange={(v) => patch(x.key, { qty: Number(v) })} options={qtys} />
                            <div className={s.prefPriceHead}>
                              <span>Most I&apos;ll pay</span>
                              <label>Any price <Switch checked={!!wnt?.anyp} onChange={(v) => patch(x.key, { anyp: v })} label={`Any price for ${x.english}`} /></label>
                            </div>
                            <div className={s.prefPriceRow}>
                              <b>{wnt?.anyp ? "Any" : rupee(cur)}<small>{wnt?.anyp ? " price" : "/kg"}</small></b>
                              <span className={cx(s.prefHint, hint.c)}>{wnt?.anyp ? "" : `+${Math.round(over * 100)}% · `}{hint.t}</span>
                            </div>
                            <input type="range" className={s.prefRange} min={x.base_price} max={top} step={10} value={cur} disabled={!!wnt?.anyp}
                              style={{ "--p": `${fill}%` } as React.CSSProperties}
                              onChange={(e) => patch(x.key, { max: Number(e.target.value) })} aria-label={`Most I'll pay for ${x.english}`} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </Reveal>
        </div>
      </section>

      <section className={cx(s.block, s.prefSplit)}>
        <div className={cx("card", s.chanCard)}>
          <h2 className="h3">How to reach me</h2>
          <p className="small muted">We try these in order, {STEP_MIN} minutes apart, and stop the moment you open the app.</p>
          <ol className={s.chans}>
            {CHANNELS.map((c, i) => {
              const on = channels.includes(c);
              return (
                <li key={c} className={cx(on && s.chanOn)}>
                  <span className={s.chanN}>{i + 1}</span>
                  <span className={s.chanName}>{c}</span>
                  <span className="small muted">{i === 0 ? "right away" : `+${i * STEP_MIN} min`}</span>
                  <Switch checked={on} onChange={(v) => edit(() => setChannels((cs) => (v ? [...cs, c] : cs.filter((x) => x !== c))))} label={c} />
                </li>
              );
            })}
          </ol>
        </div>
        <div className={cx("card", "blue-card", s.tryCard)}>
          <h2 className="h3">Open to trying new fish</h2>
          <p className="small" style={{ opacity: 0.82 }}>Get offers for boneless fish you haven&apos;t asked for: half a kilo at the fixed price, only when a fresh catch has room.</p>
          <div className="row spread" style={{ marginTop: 18 }}>
            <span className={s.tryState}>{open ? "Yes, surprise me" : "Only my fish"}</span>
            <Switch checked={open} onChange={(v) => edit(() => setOpen(v))} label="Open to trying new fish" />
          </div>
        </div>
      </section>

      <div className={s.saveBar} data-savebar style={{ opacity: 0, transform: "translateY(140px)" }}>
        <span>Unsaved changes · {count} fish · {channels.length} channels</span>
        <button className="btn light sm" onClick={() => { setDirty(false); }}>Discard</button>
        <button className="btn sm" style={{ "--bg": "var(--blue)" } as React.CSSProperties} onClick={save}><Save size={14} /> Save</button>
      </div>
    </>
  );
}
