// Downloads the satellite tiles behind the trip maps (TripMap) into public/media/map/{z}/{x}/{y}.jpg,
// so the site and the self-contained artifact build work offline.
//   node scripts/map-tiles.mjs
// Imagery: "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH
// (Contains modified Copernicus Sentinel data 2016)", CC BY 4.0.
// Keep REGIONS in step with TILE_SETS in src/components/ui/TripMap.tsx.

import fs from "node:fs/promises";
import path from "node:path";

const URL = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;
const OUT = path.resolve("public/media/map");

// [zoom, west, south, east, north]: wide and coarse underneath, sharp along the ECR kuppams
export const REGIONS = [
  [11, 79.85, 12.45, 80.75, 13.55],
  [13, 80.05, 12.75, 80.55, 13.2],
  [14, 80.15, 12.86, 80.45, 13.1],
];

const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
const ty = (lat, z) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);

async function get(z, x, y) {
  const file = path.join(OUT, String(z), String(x), `${y}.jpg`);
  try { await fs.access(file); return "cached"; } catch { /* fetch it */ }
  for (let i = 0; i < 4; i++) {
    const r = await fetch(URL(z, x, y)).catch(() => null);
    if (r?.ok) {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
      return "new";
    }
    await new Promise((res) => setTimeout(res, 500 * (i + 1)));
  }
  throw new Error(`tile ${z}/${x}/${y} failed`);
}

for (const [z, w, s, e, n] of REGIONS) {
  const jobs = [];
  for (let x = tx(w, z); x <= tx(e, z); x++) for (let y = ty(n, z); y <= ty(s, z); y++) jobs.push([z, x, y]);
  let done = 0;
  for (let i = 0; i < jobs.length; i += 6) {
    await Promise.all(jobs.slice(i, i + 6).map((j) => get(...j)));
    done += Math.min(6, jobs.length - i);
  }
  console.log(`z${z}: ${done} tiles  x ${tx(w, z)}-${tx(e, z)}  y ${ty(n, z)}-${ty(s, z)}`);
}
