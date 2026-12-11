// Builds the sample network and a few hours of history, so every screen has
// something real on it the moment the app opens:
//  - yesterday: Murugan sold trevally (delivered, paid out); Kumar came back with no catch;
//  - this morning: Murugan's grouper sold out at auction, packed, paid and on its way;
//  - right now: Selvam's seer fish is open for orders, and Raja is still at sea.
// The history is built by running the real pipeline at earlier (virtual) times,
// with a fixed random seed, so a reload rebuilds exactly the same history.

import { BOUGHT, boatRate, CUSTOMERS, FISHERMEN, KUPPAMS, SPECIES, WANTS } from "./data";
import { seedBase, seedRandom, setClock, w } from "./db";
import {
  allocate, computeYield, deliver, demoScan, dispatch, finishTrip, land, markSeen, offer, pack, payPack, scanSave, settle, startTrip,
} from "./pipeline";

const H = 3600e3, M = 60e3;

export function seed() {
  seedRandom(20261211);
  const T = seedBase();
  const at = (ms: number) => setClock(T + ms);
  try {
    at(-48 * H);
    for (const [name, lat, lng] of KUPPAMS) w("CREATE (:Kuppam {name: $name, lat: $lat, lng: $lng})", { name, lat, lng });
    for (const [key, en, wst, p] of SPECIES)
      w("CREATE (:Species {key: $key, english: $en, wastage: $w, base_price: $p, boat_rate: $r})", { key, en, w: wst, p, r: boatRate(p, wst) });
    for (const [fid, fname, bid, bname, kup, phone] of FISHERMEN)
      w("MATCH (k:Kuppam {name: $kup}) CREATE (f:Fisherman {id: $fid, name: $fname, phone: $phone})-[:OWNS]->(b:Boat {id: $bid, name: $bname})-[:BASED_AT]->(k)", { fid, fname, bid, bname, kup, phone });
    w("MATCH (k:Kuppam {name: 'Neelankarai'}) CREATE (:Cleaner {id: 'CL1', name: 'Neelankarai cleaning unit'})-[:LOCATED_AT]->(k)");
    w("CREATE (:Courier {name: 'Porter'})");
    for (const [id, name, area, channels, open, tq, since] of CUSTOMERS)
      w("CREATE (:Customer {id: $id, name: $name, area: $area, channels: $channels, open_to_try: $open, try_qty: $tq, since: $since})", { id, name, area, channels, open, tq, since });
    for (const [cid, sp, lo, hi, anyp, qty] of WANTS)
      w("MATCH (c:Customer {id: $cid}), (s:Species {key: $sp}) CREATE (c)-[:WANTS {min_price: $lo, max_price: $hi, any_price: $anyp, qty_kg: $qty}]->(s)", { cid, sp, lo, hi, anyp, qty });
    for (const [cid, sp, t, r] of BOUGHT)
      w("MATCH (c:Customer {id: $cid}), (s:Species {key: $sp}) CREATE (c)-[:BOUGHT {times: $t, rating: $r}]->(s)", { cid, sp, t, r });

    // ---- yesterday: Kumar goes out and comes back empty
    at(-31 * H); const k1 = startTrip("B4", "tag");
    at(-25 * H); finishTrip(k1, "nocatch", { hours: 6, km: 7.8 });

    // ---- yesterday: Murugan's trevally, fixed price, delivered, paid out
    at(-29 * H); const m0 = startTrip("B1", "phone");
    at(-23.5 * H); finishTrip(m0, "real", { hours: 5.5, km: 10.4 });
    at(-23.3 * H); const c0 = land("B1", "trevally", 8, m0);
    at(-23.2 * H); scanSave(c0, demoScan("trevally", 96));
    at(-23.1 * H); offer(c0); computeYield(c0);
    markSeen(c0, "C09");
    at(-22 * H); allocate(c0); const p0 = pack(c0);
    at(-21.8 * H); for (const p of p0) payPack(p.pack_id, "upi", "anitha@okbank");
    at(-21.5 * H); for (const p of p0) dispatch(p.pack_id);
    at(-21 * H); settle(c0);
    at(-20.6 * H); for (const p of p0) deliver(p.pack_id);

    // ---- this morning: Murugan's grouper, demand > fillet, so an auction
    at(-7.5 * H); const m1 = startTrip("B1", "phone");
    at(-2 * H); finishTrip(m1, "real", { hours: 5.5, km: 11.2 });
    at(-115 * M); const c1 = land("B1", "grouper", 10, m1);
    at(-112 * M); scanSave(c1, demoScan("grouper", 97));
    at(-110 * M); offer(c1); computeYield(c1);
    at(-104 * M); for (const cu of ["C01", "C02", "C06"]) markSeen(c1, cu);
    at(-90 * M); for (const cu of ["C03", "C04"]) markSeen(c1, cu);
    at(-60 * M); allocate(c1); const p1 = pack(c1);
    const by = (id: string) => p1.find((p) => p.customerId === id);
    at(-56 * M); if (by("C01")) payPack(by("C01")!.pack_id, "upi", "priya@okaxis");
    at(-54 * M); if (by("C02")) payPack(by("C02")!.pack_id, "card", "Visa ···· 4242");
    at(-52 * M); if (by("C04")) payPack(by("C04")!.pack_id, "cod", "Cash to the Porter rider");
    at(-50 * M); settle(c1);
    at(-40 * M); for (const p of p1) dispatch(p.pack_id);
    at(-12 * M); if (by("C01")) deliver(by("C01")!.pack_id);

    // ---- right now: Selvam's seer fish is open for orders
    at(-6.2 * H); const s1 = startTrip("B2", "tag");
    at(-45 * M); finishTrip(s1, "real", { hours: 5.4, km: 12.6 });
    at(-40 * M); const c2 = land("B2", "seer", 12, s1);
    at(-38 * M); scanSave(c2, demoScan("seer", 96));
    at(-36 * M); offer(c2); computeYield(c2);

    // ---- Raja is still at sea
    at(-3 * H); startTrip("B3", "phone");
  } finally {
    setClock(null);
    seedRandom(null);
  }
}
