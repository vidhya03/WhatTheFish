// The boat-to-plate pipeline. Every step reads and writes the RelateDB graph.
// Ported from the original single-page demo (web/index.html), with payments,
// delivery, fisherman payouts and refunds added.

/* eslint-disable @typescript-eslint/no-explicit-any */
import { BONUS_SHARE, CHANNELS, GATE, PAY_METHODS, PORTION, SIM_HOURS, STEP_MIN, TRIP_RULES, type PayKey } from "./data";
import { type GNode, type GRel, iso, now, nowMs, q, q1, rand, rid, type Row, w } from "./db";

export type Species = { key: string; english: string; tamil: string; script: string; wastage: number; base_price: number; boat_rate: number };

// ------------------------------------------------------------ lookups
export const speciesList = (): Species[] =>
  q("MATCH (s:Species) RETURN s.key AS key, s.english AS english, s.tamil AS tamil, s.script AS script, s.wastage AS wastage, s.base_price AS base_price, s.boat_rate AS boat_rate ORDER BY s.english") as Species[];
export const speciesByKey = (k: string) => speciesList().find((s) => s.key === k);

export const fishermen = () =>
  q("MATCH (f:Fisherman)-[:OWNS]->(b:Boat)-[:BASED_AT]->(k:Kuppam) RETURN f.id AS id, f.name AS name, f.phone AS phone, b.id AS boat, b.name AS boatName, k.name AS kuppam ORDER BY f.id");
export const fisherman = (id: string) => fishermen().find((f) => f.id === id);
export const customers = () =>
  q("MATCH (c:Customer) RETURN c.id AS id, c.name AS name, c.area AS area, c.channels AS channels, c.open_to_try AS open ORDER BY c.id")
    .sort((a, b) => (a.id === "C11" ? -1 : b.id === "C11" ? 1 : a.id.localeCompare(b.id)));
export const customer = (id: string) =>
  q1("MATCH (c:Customer {id: $id}) RETURN c.id AS id, c.name AS name, c.area AS area, c.channels AS channels, c.open_to_try AS open, c.try_qty AS tryQty", { id });

export const catchInfo = (id: string) =>
  q1(`MATCH (b:Boat)-[:LANDED]->(c:Catch {id: $id}), (b)-[:BASED_AT]->(k:Kuppam), (f:Fisherman)-[:OWNS]->(b)
OPTIONAL MATCH (c)-[:OF_SPECIES]->(s:Species)
OPTIONAL MATCH (c)-[:HAS_SCAN]->(sc:Scan)
RETURN c AS c, b.id AS boatId, b.name AS boat, f.id AS fid, f.name AS fisherman, k.name AS kuppam,
       s.key AS skey, s.english AS species, s.tamil AS tamil, s.script AS script, s.base_price AS base, s.boat_rate AS boatRate, s.wastage AS wastage,
       sc.freshness AS fr, sc.label AS label, sc.mode AS mode, sc.reasons AS reasons`, { id });

// ------------------------------------------------------------ 0. trips (GPS-certified)
export const TRIP_START = `MATCH (b:Boat {id: $boat})-[:BASED_AT]->(k:Kuppam)
CREATE (b)-[:MADE]->(t:Trip {id: $id, departed_at: $dep, gps: $gps, status: 'at_sea'})-[:DEPARTED_FROM]->(k)`;
export const TRIP_END = `MATCH (t:Trip {id: $id})
SET t.returned_at = $ret, t.departed_at = $dep, t.lats = $lats, t.lngs = $lngs,
    t.max_km = $km, t.hours = $hours, t.certified = $ok, t.status = 'back', t.outcome = $outcome`;

export function startTrip(boat: string, gps: "phone" | "tag") {
  const id = rid("TRIP");
  w(TRIP_START, { boat, id, dep: now(), gps });
  return id;
}

/** How the trip ends in the demo: as it really happened, or one of the rule-breaking cases. */
export type TripEnd = "real" | "long" | "short" | "nocatch";

export function finishTrip(id: string, mode: TripEnd = "real", fixed?: { hours?: number; km?: number }) {
  const t = q1("MATCH (t:Trip {id: $id})-[:DEPARTED_FROM]->(k:Kuppam) RETURN t.departed_at AS dep, k.lat AS lat, k.lng AS lng", { id });
  const ret = nowMs();
  let h = fixed?.hours ?? (ret - new Date(t.dep).getTime()) / 3600e3;
  let simulated = false;
  if (fixed?.hours == null) {
    if (mode === "long") h = 26;
    else if (h < TRIP_RULES.minHours || h > TRIP_RULES.maxHours) { h = SIM_HOURS; simulated = true; }
  }
  h = Math.round(h * 10) / 10;
  const dep = ret - h * 3600e3;
  const km = fixed?.km ?? (mode === "short" ? 1.6 : mode === "nocatch" ? 7.8 : 9 + Math.round(rand() * 40) / 10);
  const n = 18, lats: number[] = [], lngs: number[] = [];
  for (let i = 0; i <= n; i++) {
    const f = Math.sin((Math.PI * i) / n), wob = Math.sin(i * 1.7) * 0.5;
    lats.push(+(t.lat + (f * km * 0.32 + wob) / 111).toFixed(5));
    lngs.push(+(t.lng + (f * km) / 108).toFixed(5));
  }
  const ok = km >= TRIP_RULES.minKm && h >= TRIP_RULES.minHours && h <= TRIP_RULES.maxHours;
  w(TRIP_END, { id, ret: iso(ret), dep: iso(dep), lats, lngs, km, hours: h, ok, outcome: mode === "nocatch" ? "no_catch" : "returned" });
  return { simulated, ok };
}
export const tagNoCatch = (id: string) => w("MATCH (t:Trip {id: $id}) SET t.outcome = 'no_catch'", { id });
export const closeTrip = (id: string) => w("MATCH (t:Trip {id: $id}) SET t.outcome = 'closed'", { id });

export type TripView = {
  id: string; boat: string; boatName: string; kuppam: string; lat0: number; lng0: number; lats: number[]; lngs: number[];
  km: number; hours: number; ok: boolean; gps: string; dep: string; ret?: string; status: string; outcome?: string;
};
export function tripView(id: string): TripView | null {
  const r = q1("MATCH (b:Boat)-[:MADE]->(t:Trip {id: $id})-[:DEPARTED_FROM]->(k:Kuppam) RETURN t, b.id AS boat, b.name AS boatName, k.name AS kuppam, k.lat AS lat0, k.lng AS lng0", { id });
  if (!r) return null;
  const p = r.t.properties;
  return { id, boat: r.boat, boatName: r.boatName, kuppam: r.kuppam, lat0: r.lat0, lng0: r.lng0, lats: p.lats || [], lngs: p.lngs || [], km: p.max_km, hours: p.hours, ok: !!p.certified, gps: p.gps, dep: p.departed_at, ret: p.returned_at, status: p.status, outcome: p.outcome };
}
export const latestTrip = (boat: string) =>
  q1(`MATCH (:Boat {id: $boat})-[:MADE]->(t:Trip) OPTIONAL MATCH (c:Catch)-[:FROM_TRIP]->(t)
RETURN t.id AS id, t.status AS status, t.outcome AS outcome, t.certified AS ok, c.id AS catchId ORDER BY t.departed_at DESC LIMIT 1`, { boat });

export const allTrips = () =>
  q(`MATCH (f:Fisherman)-[:OWNS]->(b:Boat)-[:MADE]->(t:Trip)-[:DEPARTED_FROM]->(k:Kuppam)
OPTIONAL MATCH (c:Catch)-[:FROM_TRIP]->(t) OPTIONAL MATCH (c)-[:OF_SPECIES]->(s:Species)
RETURN t.id AS id, f.name AS fisherman, b.name AS boat, b.id AS boatId, k.name AS kuppam, k.lat AS lat, k.lng AS lng, t.status AS status, t.certified AS ok, t.outcome AS outcome,
       t.departed_at AS dep, t.returned_at AS ret, t.hours AS hours, t.max_km AS km, c.id AS catchId, c.raw_kg AS kg, c.status AS cstatus, c.freshness AS fr, s.english AS species, s.key AS skey
ORDER BY t.departed_at DESC`);

// ------------------------------------------------------------ 1. land
export const LAND = `MATCH (b:Boat {id: $boat})-[:BASED_AT]->(k:Kuppam), (b)-[:MADE]->(t:Trip {id: $trip, certified: true})
CREATE (b)-[:LANDED]->(c:Catch {id: $id, raw_kg: $kg, declared: $sp, landed_at: $at, status: 'landed'})-[:AT]->(k)
CREATE (c)-[:FROM_TRIP]->(t)
SET t.outcome = 'catch'`;
export function land(boat: string, sp: string, rawKg: number, tripId: string) {
  const t = tripId ? q1("MATCH (:Boat {id: $boat})-[:MADE]->(t:Trip {id: $trip}) RETURN t.certified AS ok, t.outcome AS o", { boat, trip: tripId }) : null;
  if (!t || !t.ok || t.o === "no_catch") throw new Error("No certified trip for this boat: the catch can't be landed or sold.");
  const id = rid("CATCH");
  w(LAND, { boat, id, kg: rawKg, sp, at: now(), trip: tripId });
  return id;
}

// ------------------------------------------------------------ 2. freshness scan
export const band = (n: number) => (n >= 95 ? "fresh" : n >= 90 ? "good" : "not fresh");
export type ScanResult = { mode: "ai" | "demo"; species_key: string; confidence: number; freshness: number; label: string; reasons: string[] };

export function demoScan(declared: string, score: number): ScanResult {
  const reasons = score >= 95
    ? ["Clear, bulging eyes", "Bright red gills", "Shiny skin, tight scales"]
    : score >= 90
      ? ["Eyes slightly cloudy", "Gills red, a little darker", "Firm body"]
      : ["Dull, sunken eyes", "Brownish gills", "Soft flesh where pressed"];
  return { mode: "demo", species_key: declared, confidence: 0.92, freshness: score, label: band(score), reasons };
}
export const SCAN = `MATCH (c:Catch {id: $catch}), (s:Species {key: $sp})
CREATE (c)-[:HAS_SCAN]->(scan:Scan {id: $id, freshness: $fr, label: $label, confidence: $conf, mode: $mode, at: $at, reasons: $reasons})-[:IDENTIFIED_AS]->(s)
MERGE (c)-[:OF_SPECIES]->(s)
SET c.status = CASE WHEN $fr >= $gate THEN 'scanned' ELSE 'rejected' END, c.freshness = $fr`;
export function scanSave(catchId: string, r: ScanResult) {
  w(SCAN, { catch: catchId, sp: r.species_key, id: rid("SCAN"), fr: r.freshness, label: r.label, conf: r.confidence, mode: r.mode, at: now(), reasons: r.reasons, gate: GATE });
  return { ...r, accepted: r.freshness >= GATE };
}

// ------------------------------------------------------------ 3. match, notify, bids
export const MATCH = `MATCH (c:Catch {id: $catch})-[:OF_SPECIES]->(s:Species)
MATCH (cu:Customer)
OPTIONAL MATCH (cu)-[w:WANTS]->(s)
OPTIONAL MATCH (cu)-[b:BOUGHT]->(s)
WITH c, s, cu, w, b
WHERE w IS NOT NULL OR cu.open_to_try = true
RETURN cu.id AS id, cu.name AS name, cu.area AS area, cu.channels AS channels,
       w IS NOT NULL AS wants, w.any_price AS any_price, w.max_price AS max_price,
       coalesce(w.qty_kg, cu.try_qty) AS qty_kg, b.times AS bought_times, b.rating AS rating, s.base_price AS base, s.english AS species`;
export const NOTIFY = `MATCH (c:Catch {id: $catch}), (cu:Customer {id: $cu})
CREATE (c)-[:NOTIFY {channel: $ch, step: $step, due_at: $due, status: $status}]->(cu)`;
export const BID = `MATCH (c:Catch {id: $catch}), (cu:Customer {id: $cu})
MERGE (cu)-[b:BID]->(c)
SET b.qty_kg = $qty, b.max_price = $max, b.any_price = $anyp, b.auto = $auto, b.at = $at, b.pack_price = $pp`;

export const rupee = (n: number) => "₹" + Math.round(Number(n)).toLocaleString("en-IN");

function notifyPlan(catchId: string, cu: string, channels: string[]) {
  const list = CHANNELS.filter((c) => channels.includes(c));
  const t0 = nowMs();
  list.forEach((ch, i) => w(NOTIFY, { catch: catchId, cu, ch, step: i + 1, due: iso(t0 + i * STEP_MIN * 60e3), status: i === 0 ? "sent" : "scheduled" }));
}
export const trail = (catchId: string, cu: string) =>
  q("MATCH (:Catch {id: $c})-[n:NOTIFY]->(:Customer {id: $cu}) RETURN n.channel AS ch, n.step AS step, n.due_at AS due, n.status AS status ORDER BY n.step", { c: catchId, cu });
/** The customer opened the app: stop the rest of their notification sequence for this catch. */
export const markSeen = (catchId: string, cu: string) =>
  w("MATCH (:Catch {id: $c})-[n:NOTIFY]->(:Customer {id: $cu}) WHERE n.status = 'scheduled' SET n.status = 'stopped'", { c: catchId, cu });
/** Ten minutes pass: send the next scheduled channel to everyone who hasn't opened it. */
export function advanceNotify(catchId: string) {
  const next = q(`MATCH (:Catch {id: $c})-[n:NOTIFY]->(cu:Customer) WHERE n.status = 'scheduled' RETURN cu.id AS cu, min(n.step) AS step`, { c: catchId });
  for (const r of next) w("MATCH (:Catch {id: $c})-[n:NOTIFY {step: $step}]->(:Customer {id: $cu}) SET n.status = 'sent'", { c: catchId, cu: r.cu, step: r.step });
  return next.length;
}
export const inbox = (cu: string) =>
  q(`MATCH (c:Catch)-[n:NOTIFY]->(:Customer {id: $cu}) WHERE n.status = 'sent'
MATCH (c)-[:OF_SPECIES]->(s:Species), (b:Boat)-[:LANDED]->(c), (c)-[:AT]->(k:Kuppam)
RETURN c.id AS catchId, n.channel AS ch, n.due_at AS at, s.english AS species, s.key AS skey, s.base_price AS base, b.name AS boat, k.name AS kuppam, c.freshness AS fr
ORDER BY n.due_at DESC`, { cu });

export function placeBid(cu: string, catchId: string, qty: number, max: number, anyp: boolean, auto: boolean, pp: number | null = null) {
  w(BID, { catch: catchId, cu, qty, max, anyp, auto, at: now(), pp });
}
export const cancelBid = (cu: string, catchId: string) => w("MATCH (:Customer {id: $cu})-[b:BID]->(:Catch {id: $catch}) DELETE b", { cu, catch: catchId });

export function offer(catchId: string, { acceptOpen = false } = {}) {
  const info = catchInfo(catchId);
  const offers = q(MATCH, { catch: catchId }).map((r) => {
    let reason = r.wants ? "Asked for " + info.species + (r.any_price ? ", price doesn't matter" : ", up to " + rupee(r.max_price) + "/kg") : "Open to trying new boneless fish";
    if (r.bought_times) reason += ` · bought it ${r.bought_times}× before, rated ${r.rating}/5`;
    w("MATCH (c:Catch {id: $catch}), (cu:Customer {id: $cu}) MERGE (c)-[o:OFFERED_TO]->(cu) SET o.reason = $reason, o.at = $at", { catch: catchId, cu: r.id, reason, at: now() });
    notifyPlan(catchId, r.id, r.channels || ["App"]);
    if (r.wants) placeBid(r.id, catchId, r.qty_kg, r.any_price ? 0 : r.max_price, !!r.any_price, true);
    else if (acceptOpen) placeBid(r.id, catchId, r.qty_kg, r.base, false, false);
    return { ...r, reason };
  });
  w("MATCH (c:Catch {id: $id}) SET c.status = 'offered', c.offered_at = $at", { id: catchId, at: now() });
  return offers;
}

// ------------------------------------------------------------ 4. yield
export const YIELD = `MATCH (c:Catch {id: $catch})-[:OF_SPECIES]->(s:Species)
SET c.fillet_kg = round(c.raw_kg * (1 - s.wastage), 2),
    c.portions = toInteger(floor(c.raw_kg * (1 - s.wastage) / $portion))
RETURN c.raw_kg AS raw_kg, s.wastage AS wastage, c.fillet_kg AS fillet_kg, c.portions AS portions`;
export function computeYield(catchId: string) {
  const r = w(YIELD, { catch: catchId, portion: PORTION })[0];
  const d = q1("MATCH (cu:Customer)-[b:BID]->(c:Catch {id: $catch}) RETURN sum(b.qty_kg) AS kg, count(cu) AS n", { catch: catchId });
  return { ...r, demand_kg: d?.kg || 0, bidders: d?.n || 0 };
}

// ------------------------------------------------------------ 5. allocate: fixed price, or a uniform-price auction
export const BIDS = `MATCH (c:Catch {id: $catch})-[:OF_SPECIES]->(s:Species)
MATCH (cu:Customer)-[b:BID]->(c)
RETURN cu.id AS id, cu.name AS name, b.qty_kg AS qty_kg, b.any_price AS any_price,
       b.max_price AS max_price, b.pack_price AS pack_price, cu.since AS since, s.base_price AS base_price, c.fillet_kg AS supply`;
export const bidsFor = (catchId: string) => q(BIDS, { catch: catchId });

export type Allocation = { mode: "fixed" | "auction" | "none"; price: number; base: number; rule: string; supply: number; demand: number; left: number; winners: Row[]; losers: Row[] };
/** Pure allocation logic: also used by the "what if I bid" simulator. */
export function computeAllocation(bids: Row[], supply: number, base: number): Allocation {
  const kg = (n: number) => Math.round(n * 100) / 100 + " kg";
  if (!bids.length) return { mode: "none", price: base, base, rule: "No orders came in for this catch.", supply, demand: 0, left: supply, winners: [], losers: [] };
  const demand = Math.round(bids.reduce((a, b) => a + b.qty_kg, 0) * 100) / 100;
  const order = [...bids].sort((a, b) => (a.any_price !== b.any_price ? (a.any_price ? -1 : 1) : (b.max_price || 0) - (a.max_price || 0) || String(a.since).localeCompare(String(b.since))));
  const winners: Row[] = [], losers: Row[] = [];
  let left = supply;
  for (const b of order) {
    if (b.qty_kg <= left + 1e-9 && (b.any_price || b.max_price >= base)) { winners.push({ ...b }); left = Math.round((left - b.qty_kg) * 100) / 100; }
    else losers.push({ ...b });
  }
  let mode: Allocation["mode"], price: number, rule: string;
  if (demand <= supply) { mode = "fixed"; price = base; rule = `Orders ${kg(demand)} ≤ fillet ${kg(supply)}: everyone pays the fixed ${rupee(base)}/kg.`; }
  else {
    mode = "auction";
    const top = Math.max(base, ...losers.filter((l) => !l.any_price).map((l) => l.max_price));
    price = Math.max(base, top + 10);
    rule = `Orders ${kg(demand)} > fillet ${kg(supply)}: auction. Everyone who wins pays one clearing price, the highest losing bid + ₹10 = ${rupee(price)}/kg, never above their own limit.`;
  }
  winners.forEach((w, i) => {
    w.rank = i + 1;
    w.price = mode === "fixed" && w.pack_price ? Math.round(w.pack_price / w.qty_kg) : w.any_price ? price : Math.min(price, w.max_price);
    w.total = Math.round(w.price * w.qty_kg);
  });
  return { mode, price, base, rule, supply, demand, left, winners, losers };
}

export function allocate(catchId: string): Allocation {
  w("MATCH (:Customer)-[r:WON|WAITLISTED]->(:Catch {id: $catch}) DELETE r", { catch: catchId });
  const bids = bidsFor(catchId);
  const info = catchInfo(catchId);
  const supply = bids[0]?.supply ?? info.c.properties.fillet_kg ?? 0;
  const a = computeAllocation(bids, supply, info.base);
  if (a.mode === "none") { w("MATCH (c:Catch {id: $id}) SET c.status = 'unsold'", { id: catchId }); return a; }
  for (const x of a.winners)
    w("MATCH (c:Catch {id: $catch}), (cu:Customer {id: $cu}) CREATE (cu)-[:WON {price_per_kg: $p, qty_kg: $qty, rank: $rank, mode: $mode, max_price: $max}]->(c)",
      { catch: catchId, cu: x.id, p: x.price, qty: x.qty_kg, rank: x.rank, mode: a.mode, max: x.any_price ? 0 : x.max_price });
  for (const l of a.losers) w("MATCH (c:Catch {id: $catch}), (cu:Customer {id: $cu}) CREATE (cu)-[:WAITLISTED {max_price: $p}]->(c)", { catch: catchId, cu: l.id, p: l.max_price });
  w("MATCH (c:Catch {id: $id}) SET c.status = 'allocated', c.price_mode = $m, c.clearing_price = $p, c.leftover_kg = $left, c.closed_at = $at", { id: catchId, m: a.mode, p: a.price, left: a.left, at: now() });
  return a;
}

// ------------------------------------------------------------ 6. clean, pack, QR
export const PACK = `MATCH (cu:Customer {id: $cu})-[w:WON]->(c:Catch {id: $catch}), (cl:Cleaner), (po:Courier {name: 'Porter'})
CREATE (p:Pack {id: $pack, order_id: $order, qty_kg: w.qty_kg, price_per_kg: w.price_per_kg, amount: $amount, packed_at: $at, status: 'packed', paid: false})
CREATE (p)-[:CUT_FROM]->(c), (p)-[:CLEANED_BY]->(cl), (p)-[:FOR]->(cu), (p)-[:SHIPPED_VIA]->(po)`;
export function pack(catchId: string) {
  const ws = q("MATCH (cu:Customer)-[w:WON]->(c:Catch {id: $catch}) RETURN cu.id AS id, cu.name AS name, w.qty_kg AS qty_kg, w.price_per_kg AS price ORDER BY w.rank", { catch: catchId });
  const packs = ws.map((x) => {
    const id = rid("PACK"), order = rid("WTF", 5);
    w(PACK, { cu: x.id, catch: catchId, pack: id, order, amount: Math.round(x.qty_kg * x.price), at: now() });
    return { pack_id: id, order_id: order, customer: x.name, customerId: x.id, qty_kg: x.qty_kg, price: x.price, amount: Math.round(x.qty_kg * x.price) };
  });
  if (packs.length) w("MATCH (c:Catch {id: $id}) SET c.status = 'packed', c.packed_at = $at", { id: catchId, at: now() });
  return packs;
}

// ------------------------------------------------------------ payments and delivery
export function payPack(packId: string, method: PayKey, detail: string) {
  const txn = rid("TXN", 10);
  const cod = method === "cod";
  w("MATCH (p:Pack {id: $id}) SET p.paid = $paid, p.pay_method = $m, p.pay_detail = $d, p.txn = $txn, p.paid_at = $at, p.confirmed = true",
    { id: packId, paid: !cod, m: method, d: detail, txn, at: now() });
  return txn;
}
export const payLabel = (k?: string) => PAY_METHODS.find((m) => m.key === k)?.label ?? "—";
export function dispatch(packId: string) { w("MATCH (p:Pack {id: $id}) WHERE p.status = 'packed' SET p.status = 'out_for_delivery', p.dispatched_at = $at", { id: packId, at: now() }); }
export function deliver(packId: string) {
  w("MATCH (p:Pack {id: $id}) SET p.status = 'delivered', p.delivered_at = $at, p.paid = true, p.paid_at = coalesce(p.paid_at, $at)", { id: packId, at: now() });
}

/** Everything needed to print a customer's receipt. */
export function receiptFor(packId: string) {
  return q1(`MATCH (p:Pack {id: $id})-[:FOR]->(cu:Customer), (p)-[:CUT_FROM]->(c:Catch)<-[:LANDED]-(b:Boat)<-[:OWNS]-(f:Fisherman),
      (c)-[:OF_SPECIES]->(s:Species), (c)-[:AT]->(k:Kuppam), (c)-[:FROM_TRIP]->(t:Trip), (cu)-[wn:WON]->(c)
RETURN p.id AS pack, p.order_id AS order, p.qty_kg AS qty, p.price_per_kg AS price, p.amount AS amount, p.paid AS paid, p.pay_method AS method,
       p.pay_detail AS detail, p.txn AS txn, p.paid_at AS paidAt, p.status AS status, p.refunded AS refunded,
       cu.name AS customer, cu.area AS area, s.english AS species, s.tamil AS tamil, s.script AS script, s.base_price AS base,
       b.name AS boat, f.name AS fisherman, k.name AS kuppam, c.id AS catchId, c.freshness AS fr, c.price_mode AS priceMode,
       t.max_km AS km, t.hours AS hours, wn.max_price AS limit`, { id: packId });
}

// ------------------------------------------------------------ fisherman payout
export function payoutQuote(catchId: string) {
  const i = catchInfo(catchId);
  const packs = q("MATCH (p:Pack)-[:CUT_FROM]->(:Catch {id: $c}) RETURN p.qty_kg AS qty, p.price_per_kg AS price", { c: catchId });
  const surplus = packs.reduce((a, p) => a + Math.max(0, p.price - i.base) * p.qty, 0);
  const raw = i.c.properties.raw_kg as number;
  const baseAmount = Math.round(raw * i.boatRate);
  const bonus = Math.round(surplus * BONUS_SHARE);
  return { raw, rate: i.boatRate, baseAmount, bonus, surplus: Math.round(surplus), amount: baseAmount + bonus, fisherman: i.fisherman, fid: i.fid, boat: i.boat, species: i.species, script: i.script, kuppam: i.kuppam };
}
export function settle(catchId: string) {
  const p = payoutQuote(catchId);
  const id = rid("PAYOUT"), ref = rid("UPI", 10);
  w(`MATCH (c:Catch {id: $catch})<-[:LANDED]-(:Boat)<-[:OWNS]-(f:Fisherman)
CREATE (po:Payout {id: $id, amount: $amount, base_amount: $base, bonus: $bonus, rate: $rate, raw_kg: $raw, ref: $ref, at: $at})-[:FOR_CATCH]->(c)
CREATE (po)-[:PAID_TO]->(f)
SET c.settled = true`, { catch: catchId, id, amount: p.amount, base: p.baseAmount, bonus: p.bonus, rate: p.rate, raw: p.raw, ref, at: now() });
  return id;
}
export const payoutsFor = (fid: string) =>
  q(`MATCH (po:Payout)-[:PAID_TO]->(:Fisherman {id: $fid}), (po)-[:FOR_CATCH]->(c:Catch)-[:OF_SPECIES]->(s:Species)
RETURN po.id AS id, po.amount AS amount, po.base_amount AS base, po.bonus AS bonus, po.rate AS rate, po.raw_kg AS raw, po.ref AS ref, po.at AS at,
       c.id AS catchId, s.english AS species, s.script AS script ORDER BY po.at DESC`, { fid });

// ------------------------------------------------------------ trace and recall
export const TRACE = `MATCH (p:Pack {id: $pack})-[:CUT_FROM]->(c:Catch)<-[:LANDED]-(b:Boat)<-[:OWNS]-(f:Fisherman),
      (c)-[:FROM_TRIP]->(t:Trip), (c)-[:AT]->(k:Kuppam), (c)-[:OF_SPECIES]->(s:Species), (c)-[:HAS_SCAN]->(scan:Scan),
      (p)-[:CLEANED_BY]->(cl:Cleaner), (p)-[:FOR]->(cu:Customer), (p)-[:SHIPPED_VIA]->(po:Courier)
RETURN p, c, t, scan, b.name AS boat, f.name AS fisherman, k.name AS kuppam, k.lat AS lat0, k.lng AS lng0, s.english AS species, s.key AS skey,
       s.tamil AS tamil, s.script AS script, cl.name AS cleaner, cu.name AS customer, cu.area AS area, po.name AS courier`;

export type Journey = {
  pack: string; order: string; species: string; skey: string; tamil: string; script: string; qty: number; price: number; amount: number;
  fisherman: string; boat: string; kuppam: string; customer: string; area: string; courier: string; cleaner: string;
  fr: number; label: string; scanMode: string; reasons: string[];
  dep: string; ret: string; km: number; hours: number; gps: string; lats: number[]; lngs: number[]; lat0: number; lng0: number;
  landed: string; rawKg: number; fillet: number; scanned: string; packed: string; dispatched?: string; delivered?: string; status: string; refunded?: boolean;
};
export function trace(packId: string): Journey | null {
  const r = q1(TRACE, { pack: packId });
  if (!r) return null;
  const p = r.p.properties, c = r.c.properties, t = r.t.properties, s = r.scan.properties;
  return {
    pack: packId, order: p.order_id, species: r.species, skey: r.skey, tamil: r.tamil, script: r.script, qty: p.qty_kg, price: p.price_per_kg, amount: p.amount,
    fisherman: r.fisherman, boat: r.boat, kuppam: r.kuppam, customer: r.customer, area: r.area, courier: r.courier, cleaner: r.cleaner,
    fr: s.freshness, label: s.label, scanMode: s.mode, reasons: s.reasons || [],
    dep: t.departed_at, ret: t.returned_at, km: t.max_km, hours: t.hours, gps: t.gps, lats: t.lats || [], lngs: t.lngs || [], lat0: r.lat0, lng0: r.lng0,
    landed: c.landed_at, rawKg: c.raw_kg, fillet: c.fillet_kg, scanned: s.at, packed: p.packed_at, dispatched: p.dispatched_at, delivered: p.delivered_at, status: p.status, refunded: p.refunded,
  };
}

export const RECALL = `MATCH (c:Catch {id: $catch})<-[:CUT_FROM]-(p:Pack)-[:FOR]->(cu:Customer)
RETURN p.id AS pack_id, cu.name AS customer, cu.id AS customerId, cu.channels AS channels, p.qty_kg AS qty_kg, p.amount AS amount, p.refunded AS refunded`;
export const recall = (catchId: string) => q(RECALL, { catch: catchId });
export function refundAll(catchId: string) {
  w("MATCH (c:Catch {id: $catch})<-[:CUT_FROM]-(p:Pack) SET p.refunded = true, p.refunded_at = $at", { catch: catchId, at: now() });
  w("MATCH (c:Catch {id: $catch}) SET c.status = 'recalled', c.recalled_at = $at", { catch: catchId, at: now() });
}

// ------------------------------------------------------------ catches overview
export const CATCHES = `MATCH (b:Boat)-[:LANDED]->(c:Catch)-[:OF_SPECIES]->(s:Species), (c)-[:AT]->(k:Kuppam), (f:Fisherman)-[:OWNS]->(b)
OPTIONAL MATCH (c)-[:HAS_SCAN]->(sc:Scan)
OPTIONAL MATCH (cu:Customer)-[bd:BID]->(c)
RETURN c.id AS id, c.status AS status, s.english AS species, s.key AS skey, s.tamil AS tamil, s.script AS script, s.base_price AS base,
       c.raw_kg AS raw, c.fillet_kg AS fillet, sc.freshness AS fr, sc.label AS label, b.name AS boat, f.name AS fisherman, f.id AS fid, k.name AS kuppam,
       c.landed_at AS landed, c.price_mode AS priceMode, c.clearing_price AS clearing, c.settled AS settled, count(bd) AS bids, sum(bd.qty_kg) AS demand
ORDER BY landed DESC`;
export const catches = () => q(CATCHES);

export function stats() {
  const atSea = q1("MATCH (t:Trip {status: 'at_sea'}) RETURN count(t) AS n")?.n ?? 0;
  const cs = q1("MATCH (c:Catch) RETURN count(c) AS n, sum(c.raw_kg) AS kg")!;
  const open = q1("MATCH (c:Catch {status: 'offered'}) RETURN count(c) AS n")?.n ?? 0;
  const packs = q1("MATCH (p:Pack) RETURN count(p) AS n, sum(CASE WHEN p.paid THEN p.amount ELSE 0 END) AS revenue, sum(CASE WHEN p.status = 'delivered' THEN 1 ELSE 0 END) AS delivered")!;
  const paid = q1("MATCH (po:Payout) RETURN sum(po.amount) AS n")?.n ?? 0;
  const orders = q1("MATCH (:Customer)-[b:BID]->(c:Catch {status: 'offered'}) RETURN count(b) AS n")?.n ?? 0;
  return { atSea, catches: cs.n ?? 0, kg: cs.kg ?? 0, open, packs: packs.n ?? 0, revenue: packs.revenue ?? 0, delivered: packs.delivered ?? 0, toFishermen: paid, orders };
}

// ------------------------------------------------------------ activity feed
export type Event = { at: string; kind: "trip" | "ok" | "bad" | "catch" | "scan" | "sale" | "pay" | "deliver" | "payout"; text: string };
export function activity(limit = 16): Event[] {
  const ev: Event[] = [];
  for (const t of q(`MATCH (f:Fisherman)-[:OWNS]->(b:Boat)-[:MADE]->(t:Trip)-[:DEPARTED_FROM]->(k:Kuppam)
RETURN f.name AS f, b.name AS b, k.name AS k, t.departed_at AS dep, t.returned_at AS ret, t.status AS st, t.certified AS ok, t.outcome AS o, t.max_km AS km`)) {
    ev.push({ at: t.dep, kind: "trip", text: `${t.f} left ${t.k} on ${t.b}` });
    if (t.ret) ev.push({ at: t.ret, kind: t.ok ? "ok" : "bad", text: t.o === "no_catch" ? `${t.b} back with no catch` : t.ok ? `${t.b} back · trip certified · ${t.km} km out` : `${t.b} back · trip not certified` });
  }
  for (const c of q(`MATCH (f:Fisherman)-[:OWNS]->(:Boat)-[:LANDED]->(c:Catch)-[:OF_SPECIES]->(s:Species) OPTIONAL MATCH (c)-[:HAS_SCAN]->(sc:Scan)
RETURN f.name AS f, c.raw_kg AS kg, s.english AS sp, c.landed_at AS at, sc.at AS sat, sc.freshness AS fr, c.closed_at AS closed, c.price_mode AS mode, c.clearing_price AS price`)) {
    ev.push({ at: c.at, kind: "catch", text: `${c.f} landed ${c.kg} kg ${c.sp}` });
    if (c.sat) ev.push({ at: c.sat, kind: c.fr >= GATE ? "scan" : "bad", text: `${c.sp} scanned · freshness ${c.fr}${c.fr >= GATE ? "" : " · rejected"}` });
    if (c.closed) ev.push({ at: c.closed, kind: "sale", text: c.mode === "auction" ? `${c.sp} auction cleared at ${rupee(c.price)}/kg` : `${c.sp} orders closed at ${rupee(c.price)}/kg` });
  }
  for (const p of q(`MATCH (p:Pack)-[:FOR]->(cu:Customer) RETURN cu.name AS cu, p.amount AS amount, p.paid_at AS paid, p.pay_method AS m, p.delivered_at AS del`)) {
    if (p.paid && p.m !== "cod") ev.push({ at: p.paid, kind: "pay", text: `${p.cu} paid ${rupee(p.amount)} by ${payLabel(p.m)}` });
    if (p.del) ev.push({ at: p.del, kind: "deliver", text: `Pack delivered to ${p.cu}` });
  }
  for (const po of q(`MATCH (po:Payout)-[:PAID_TO]->(f:Fisherman) RETURN f.name AS f, po.amount AS amount, po.at AS at`))
    ev.push({ at: po.at, kind: "payout", text: `${po.f} was paid ${rupee(po.amount)} for the catch` });
  return ev.filter((e) => e.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

// ------------------------------------------------------------ graph views
export type GraphData = { nodes: { id: string; type: string; label: string; props: Row }[]; edges: { s: string; t: string; type: string }[] };
const labelOf = (n: GNode) => {
  const t = n.labels[0], p = n.properties;
  if (t === "Scan") return "Freshness " + p.freshness;
  if (t === "Trip") return p.hours != null ? `Trip ${p.hours} h · ${p.max_km} km` : "Trip (at sea)";
  if (t === "Species") return p.english;
  if (t === "Catch" || t === "Pack" || t === "Payout") return p.id;
  return p.name ?? p.id ?? t;
};
function collect(rows: Row[], keys: [string, string, string]): GraphData {
  const nodes = new Map<string, GraphData["nodes"][number]>(), edges: GraphData["edges"] = [], seen = new Set<string>();
  const add = (n: GNode) => { if (n && !nodes.has(n.id)) nodes.set(n.id, { id: n.id, type: n.labels[0], label: String(labelOf(n)), props: n.properties }); };
  for (const row of rows) {
    const a = row[keys[0]] as GNode, r = row[keys[1]] as GRel, b = row[keys[2]] as GNode;
    add(a); if (b) add(b);
    if (r) { const k = r.start_node + ">" + r.end_node + r.type; if (!seen.has(k)) { seen.add(k); edges.push({ s: r.start_node, t: r.end_node, type: r.type }); } }
  }
  return { nodes: [...nodes.values()], edges };
}
export function graphView(catchId: string): GraphData {
  const rows = q("MATCH (c:Catch {id: $id})-[r]-(m) WHERE NOT type(r) IN ['BID', 'NOTIFY'] RETURN c AS a, r AS r, m AS b", { id: catchId }).concat(
    q(`MATCH (c:Catch {id: $id})-[]-(m)-[r]-(x)
WHERE NOT x:Catch AND NOT (x:Pack AND NOT (x)-[:CUT_FROM]->(c)) AND NOT (x:Scan AND NOT (c)-[:HAS_SCAN]->(x)) AND NOT (x:Payout AND NOT (x)-[:FOR_CATCH]->(c))
  AND type(r) IN ['OWNS','BASED_AT','FOR','CLEANED_BY','SHIPPED_VIA','IDENTIFIED_AS','LOCATED_AT','MADE','PAID_TO']
RETURN m AS a, r AS r, x AS b`, { id: catchId }));
  return collect(rows, ["a", "r", "b"]);
}
export function fullGraph(hide: string[] = ["NOTIFY"]): GraphData {
  const g = collect(q("MATCH (a)-[r]->(b) WHERE NOT type(r) IN $hide RETURN a, r, b", { hide }), ["a", "r", "b"]);
  const all = q("MATCH (n) RETURN n");
  const have = new Set(g.nodes.map((n) => n.id));
  for (const { n } of all) if (!have.has(n.id)) g.nodes.push({ id: n.id, type: n.labels[0], label: String(labelOf(n)), props: n.properties });
  return g;
}
