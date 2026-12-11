# WhatTheFish: the website

The WhatTheFish demo as a full website. Three apps (customer, fisherman and operator) share one live catch, and a public page lets anyone trace a pack back to the boat. Everything runs in the browser: the RelateDB graph is compiled to WebAssembly and runs inside the page, so there is no server and no database to set up.

Live demo: https://whatthefish-24u.pages.dev

## What's in it

| Route | Who it's for | What you can do |
|---|---|---|
| `/` | Everyone | The demo hub: one card per app, live numbers from the graph, and photo and video credits. |
| `/customer` | People who buy fish | Signed out, the page walks through the story: hero film, live activity ticker, *Pull the line* (six links from your door back to the boat), *How it works*, *One morning* (a short film from 04:30 to 11:45 that you scroll through), today's catch and sign-in. Signed in: **Today's catch** (what you're watching for, fresh catch for you, the counter, and your messages), **My orders** (receipts, pay by UPI, card, net banking, wallet or cash) and **My fish** (fish you want, how much, the most you'll pay, which channels to notify in which order, and whether you're open to trying new fish). |
| `/fisherman` | Boat owners | Sign in with a fishing licence card. **Today**: start a GPS-tracked trip, come back to shore, post the catch with a photo and weight, see its freshness score, who asked for it, the orders against the boneless fillet and where it is now. **My catches** and **Earnings** (UPI payouts, plus half of any auction bonus). |
| `/operator` | The WhatTheFish team | **Board** (live numbers, today's catches, boats at sea, live feed), **Orders** (close orders: a fixed price when there's enough fish, an auction when there isn't, with a what-if desk), **Packing** (packs, printable QR labels), **Payouts**, **Recall** (one hop from a catch to every pack and customer) and the **Graph** explorer. |
| `/trace?id=PACK-…` | Anyone who scans a pack's QR | The pack's whole journey: packed, cleaned, scored, landed, the GPS trip on a satellite map and the fisherman, plus the freshness promise. |

Open the apps in separate tabs: post a catch as the fisherman, order it as the customer, close and pack it as the operator, and every tab updates instantly.

## How it works

- **The graph runs in the page.** `public/relate/` holds RelateDB built for WebAssembly. `src/lib/seed.ts` loads the sample Chennai network (kuppams, boats, fishermen, species, customers and their preferences).
- **One pipeline.** `src/lib/pipeline.ts` holds the boat-to-plate steps (trip, land, scan, match, notify, yield, allocate, pack, deliver, pay, refund). Each one is a Cypher read or write on the graph.
- **It remembers and stays in sync.** `src/lib/db.ts` records every write, saves it to `localStorage` and replays it on load, so a reload keeps your demo state. Writes are broadcast to other open tabs. `src/lib/store.ts` re-runs React queries after any change.
- **Real footage.** ECR coast video and photos live in `public/media/`, with credits in `THIRD_PARTY.md` and in the hub footer. The trip maps use satellite tiles stored locally in `public/media/map/`.

## Run it

Needs Node.js 20 or newer.

```bash
cd site
npm install
npm run dev
```

Open http://localhost:3000. The dev server also accepts connections from your local network, so you can open `http://<this-computer's-ip>:3000/customer` on a phone on the same Wi-Fi.

Production build:

```bash
npm run build && npm start
```

### Static export and deploy

The site can be built as plain static files that any host can serve:

```bash
EXPORT=1 npm run build          # writes out/
```

It's deployed to Cloudflare Pages, project `whatthefish`:

```bash
npx wrangler pages deploy out --project-name whatthefish --branch main
```

Only deploy to the existing project. Don't run `wrangler pages project create` again: it starts a migration to Workers that rewrites the project files.

Other build options:

- `NEXT_PUBLIC_BASE_PATH=/sub` serves the site from a sub-path.
- A single self-contained page with hash routing (`#customer`, `#fisherman`, `#operator`, `#trace-PACK-…`) for a shareable link:

  ```bash
  ARTIFACT=1 EXPORT=1 NEXT_PUBLIC_HASH_ROUTER=1 NEXT_PUBLIC_BASE_PATH=. npx next build && node scripts/artifact.mjs
  ```

### Media scripts

- `node scripts/images.mjs`: after adding or replacing a photo in `public/media/`, writes WebP copies at 480 px, 960 px and full width, and records them in `src/lib/media-sizes.ts`. Each screen then downloads only the pixels it needs.
- `node scripts/map-tiles.mjs`: downloads the satellite map tiles for the trip maps, so the site works offline.

## Phones and laptops

Every page is laid out for phones (from 360 px wide) and laptops, and checked at 360, 390, 820, 1024, 1280, 1440 and 1920 px. Scrolling is tuned to stay smooth on mid-range phones:

- On touch screens the phone's own scrolling is used. Smooth scrolling (Lenis) is only for mouse and trackpad.
- Photos are served as responsive WebP. Videos load only when you scroll near them and play only while on screen.
- Looping motion (the ticker, the bobbing pack and hook, the waves) runs as compositor animations. Sections you've scrolled past pause their animations.
- No background blur behind moving content on phones, and the header doesn't touch the page layout while you scroll.

Measured on an emulated phone with its CPU slowed 4×, scrolling the whole customer page went from 9 to about 69 frames per second, and long main-thread stalls went from about 9 s to none.

## Project layout

```
site/
  src/app/                 routes: / (hub), /customer, /fisherman, /operator, /trace
  src/components/
    customer/              landing story (Pull the line, How it works, One morning), Today, Orders, My fish
    fisherman/             sign-in, Today (trip and posted catch), My catches, Earnings
    operator/              Board, Orders, Packing, Payouts, Recall, Graph explorer
    system/                app shell, header, smooth scroll, page transitions, toasts, cursor
    ui/                    hero, media (responsive images and video), rails, cards, trip map, label printer
    brand/                 logo, shark mark, preloader
  src/lib/                 db (in-browser RelateDB), seed, pipeline, store, media list, formatting
  public/relate/           RelateDB WebAssembly build
  public/media/            footage, photos (with WebP sizes) and map tiles
  scripts/                 images.mjs, map-tiles.mjs, artifact.mjs
```

Built with Next.js 16 (App Router), React 19, TypeScript, GSAP and Lenis. This Next.js version has breaking changes from older releases; see `AGENTS.md` before changing framework code.

## Status (12 Dec 2026)

Built so far:

- The hub and all four apps above, working end to end on the in-browser graph, with live sync between tabs.
- Payments, delivery, fisherman payouts, refunds and recall on top of the original pipeline.
- Real ECR footage and photos, Tamil names, and a full credits list.
- Layouts for phones and laptops. On phones, *Pull the line* pins and reels sideways as it does on laptops, and *How it works* pins and steps through one card at a time.
- A scroll performance pass across every page (see above).
- Static export, a Cloudflare Pages deploy and a single-page shareable build.

People, prices, payments, GPS tracks and notifications are sample data or simulated.

## License

Apache 2.0, like the rest of WhatTheFish. Third-party code and media: see `THIRD_PARTY.md`.
