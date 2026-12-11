// Turns the static export (out/) into one self-contained page for the shareable
// link: every path relative to index.html, hash routing (#customer, #fisherman,
// #operator, #trace-PACK-...), and a search description after the <title>.
//
//   ARTIFACT=1 EXPORT=1 NEXT_PUBLIC_HASH_ROUTER=1 NEXT_PUBLIC_BASE_PATH=. npx next build && node scripts/artifact.mjs
import fs from "node:fs";
import path from "node:path";

const out = path.resolve("out");
// With a custom distDir, `next build` writes the export there: copy it to out/.
const dist = path.resolve(".next-artifact");
if (fs.existsSync(path.join(dist, "index.html"))) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(dist, out, { recursive: true });
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

// 1. only the root page is used: drop the per-route copies and the RSC payloads of other routes
for (const name of fs.readdirSync(out)) {
  const p = path.join(out, name);
  const keep = ["index.html", "_next", "media", "relate", "favicon.ico"].includes(name);
  if (!keep) fs.rmSync(p, { recursive: true, force: true });
}

// 2. absolute /_next/ -> ./_next/ in the page, ../media/ for fonts referenced from CSS
let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
html = html.replace(/(["'(])\/_next\//g, "$1./_next/").replace(/(["'(])\.\/?\.\/_next\//g, "$1./_next/");
const desc = "WhatTheFish: a boat-to-plate fish traceability demo for Chennai with three linked apps, a customer shop, a fisherman's trip and catch app and an operator console, sharing one live in-browser graph. Real photos and video, a coded koi preloader, receipts that print, a fair auction and QR journeys.";
if (!html.includes('name="claude:search"')) html = html.replace("</title>", `</title><meta name="claude:search" content="${desc}">`);
fs.writeFileSync(path.join(out, "index.html"), html);

for (const f of walk(path.join(out, "_next"))) {
  if (f.endsWith(".css")) {
    const s = fs.readFileSync(f, "utf8");
    const t = s.replace(/url\((["']?)(?:\.)?\/_next\/static\/media\//g, "url($1../media/");
    if (t !== s) fs.writeFileSync(f, t);
  }
}

// 3. the host reserves names that start with "_": serve _next/ as next/
fs.renameSync(path.join(out, "_next"), path.join(out, "next"));
for (const d of fs.readdirSync(path.join(out, "next", "static"))) {
  const p = path.join(out, "next", "static", d);
  if (fs.readdirSync(p).some((f) => f.startsWith("_"))) fs.rmSync(p, { recursive: true, force: true }); // build manifests, unused by the app router
}
const fix = (f, re) => { const s = fs.readFileSync(f, "utf8"); const t = s.replace(re, (m) => m.replace("_next/", "next/")); if (t !== s) fs.writeFileSync(f, t); };
fix(path.join(out, "index.html"), /\.\/_next\//g);
for (const f of walk(path.join(out, "next"))) if (f.endsWith(".js")) fix(f, /(\.\/_next\/|\}\/_next\/\$\{)/g);
const left = walk(out).filter((f) => /(^|[\\/])_/.test(path.relative(out, f)));
if (left.length) console.log("Still starting with _:", left);

// 4. report
const files = walk(out);
const size = files.reduce((a, f) => a + fs.statSync(f).size, 0);
console.log(`${files.length} files, ${(size / 1048576).toFixed(1)} MiB`);
const big = files.filter((f) => fs.statSync(f).size > 30 * 1048576);
if (big.length) console.log("Over 30 MiB:", big);
