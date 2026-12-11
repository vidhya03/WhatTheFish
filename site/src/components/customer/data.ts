// Customer-side reads and writes on the in-browser graph.

import { CHANNELS } from "@/lib/data";
import { q, type Row, w } from "@/lib/db";

/** Every catch that is open for orders, with what this customer has to do with it. */
export function offersFor(me: string): Row[] {
  const rows = q(`MATCH (b:Boat)-[:LANDED]->(c:Catch {status: 'offered'})-[:OF_SPECIES]->(s:Species), (c)-[:AT]->(k:Kuppam), (f:Fisherman)-[:OWNS]->(b), (cu:Customer {id: $me})
OPTIONAL MATCH (c)-[o:OFFERED_TO]->(cu)
OPTIONAL MATCH (cu)-[bd:BID]->(c)
RETURN c.id AS id, c.raw_kg AS raw, c.fillet_kg AS fillet, c.freshness AS fr, c.landed_at AS landed, c.offered_at AS offered,
       s.key AS skey, s.english AS species, s.script AS script, s.tamil AS tamil, s.base_price AS base, s.wastage AS wastage,
       b.name AS boat, f.name AS fisherman, k.name AS kuppam, o.reason AS reason,
       bd.qty_kg AS qty, bd.max_price AS max, bd.any_price AS anyp, bd.auto AS auto, bd.pack_price AS pp
ORDER BY c.offered_at DESC`, { me });
  for (const r of rows) {
    const d = q("MATCH (:Customer)-[b:BID]->(:Catch {id: $id}) RETURN sum(b.qty_kg) AS kg, count(b) AS n", { id: r.id })[0];
    r.demand = d?.kg ?? 0;
    r.bidders = d?.n ?? 0;
    r.supply = r.fillet ?? Math.round(r.raw * (1 - r.wastage) * 100) / 100;
  }
  return rows;
}

/** Results after orders close: won (with the price) or waitlisted. */
export const resultsFor = (me: string) =>
  q(`MATCH (cu:Customer {id: $me})-[r:WON|WAITLISTED]->(c:Catch)-[:OF_SPECIES]->(s:Species), (b:Boat)-[:LANDED]->(c), (c)-[:AT]->(k:Kuppam)
RETURN type(r) AS kind, r.price_per_kg AS price, r.qty_kg AS qty, r.max_price AS max, c.id AS catchId, c.status AS status, c.price_mode AS mode,
       c.clearing_price AS clearing, c.closed_at AS closed, s.english AS species, s.key AS skey, s.script AS script, s.base_price AS base, b.name AS boat, k.name AS kuppam
ORDER BY c.closed_at DESC`, { me });

/** This customer's packs, newest first. */
export const packsFor = (me: string) =>
  q(`MATCH (p:Pack)-[:FOR]->(:Customer {id: $me}), (p)-[:CUT_FROM]->(c:Catch)-[:OF_SPECIES]->(s:Species), (b:Boat)-[:LANDED]->(c)
RETURN p.id AS id, p.order_id AS order, p.qty_kg AS qty, p.price_per_kg AS price, p.amount AS amount, p.status AS status, p.paid AS paid,
       p.confirmed AS confirmed, p.pay_method AS method, p.pay_detail AS detail, p.txn AS txn, p.packed_at AS packed, p.dispatched_at AS dispatched,
       p.delivered_at AS delivered, p.refunded AS refunded, s.english AS species, s.key AS skey, s.script AS script, b.name AS boat, c.id AS catchId
ORDER BY p.packed_at DESC`, { me });

/** Every pack in the graph (for the journey picker). */
export const allPacks = () =>
  q(`MATCH (p:Pack)-[:FOR]->(cu:Customer), (p)-[:CUT_FROM]->(c:Catch)-[:OF_SPECIES]->(s:Species), (b:Boat)-[:LANDED]->(c)
RETURN p.id AS id, p.order_id AS order, p.qty_kg AS qty, p.status AS status, p.packed_at AS packed, cu.name AS customer, s.english AS species, s.key AS skey, s.script AS script, b.name AS boat
ORDER BY p.packed_at DESC`);

/** Quick facts used on the sign-in cards. */
export function memberHints() {
  const out: Record<string, string[]> = {};
  for (const r of q(`MATCH (cu:Customer)-[:WANTS]->(s:Species) RETURN cu.id AS id, s.english AS sp ORDER BY sp`)) (out[r.id] ??= []).push(r.sp);
  const tag: Record<string, string> = {};
  for (const r of q(`MATCH (c:Catch {status: 'offered'})-[:OFFERED_TO]->(cu:Customer) RETURN DISTINCT cu.id AS id`)) tag[r.id] = "Offer waiting";
  for (const r of q(`MATCH (p:Pack)-[:FOR]->(cu:Customer) WHERE p.confirmed IS NULL AND p.refunded IS NULL RETURN DISTINCT cu.id AS id`)) tag[r.id] = "Payment due";
  return { wants: out, tag };
}

// ------------------------------------------------------------ preferences
export type Want = { key: string; qty: number; max: number; anyp: boolean };
export const wantsFor = (me: string) =>
  q("MATCH (:Customer {id: $me})-[w:WANTS]->(s:Species) RETURN s.key AS key, w.qty_kg AS qty, w.max_price AS max, w.any_price AS anyp", { me }) as Want[];

/** Replace the customer's wants, channels and open-to-try in one go. */
export function savePrefs(me: string, wants: Want[], channels: string[], open: boolean) {
  const keep = new Set(wants.map((x) => x.key));
  for (const old of wantsFor(me)) if (!keep.has(old.key)) w("MATCH (:Customer {id: $me})-[r:WANTS]->(:Species {key: $k}) DELETE r", { me, k: old.key });
  for (const x of wants)
    w(`MATCH (cu:Customer {id: $me}), (s:Species {key: $k}) MERGE (cu)-[r:WANTS]->(s)
SET r.qty_kg = $qty, r.max_price = $max, r.any_price = $anyp, r.min_price = coalesce(r.min_price, 0)`, { me, k: x.key, qty: x.qty, max: x.anyp ? 0 : x.max, anyp: x.anyp });
  const ch = CHANNELS.filter((c) => channels.includes(c));
  w("MATCH (cu:Customer {id: $me}) SET cu.channels = $ch, cu.open_to_try = $open, cu.try_qty = $tq", { me, ch: ch.length ? ch : ["App"], open, tq: open ? 0.5 : 0 });
}
