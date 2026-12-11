# Third-party code and media

## Code
- RelateDB (WebAssembly build, `public/relate/`), from `@relate/relate-wasm` 1.6.0, Apache-2.0.
- Original WhatTheFish project by Vidhyadharan Deivamani, Apache-2.0: https://github.com/vidhya03/WhatTheFish
- Next.js, React, GSAP (and its plugins), Lenis, qrcode-generator, lucide-react: see `package.json` for versions and licences.
- Fonts: Anton, Instrument Serif, Inter Tight, JetBrains Mono, Noto Sans Tamil (SIL Open Font License, via Google Fonts).

## Photos and video
Listed in `src/lib/media.ts` (`CREDITS`) and shown in the footer of the demo hub (`/`).

- Mixkit (Mixkit Free License): dawn sea, night sea, sunset boat, bowl of fish, nets, sea foam. https://mixkit.co
- Wikimedia Commons, each under the licence named on its page:
  - Fisherman throwing his net, Mutyalammapalem Beach (video), Pratishkhedekar, CC BY-SA 4.0
  - Barracuda in Salem fish market, Thamizhpparithi Maari, CC BY-SA 4.0
  - White pomfret, Nithin bolar k, CC BY-SA 4.0
  - Indian mackerel (Jeunara), Si Gam, CC BY-SA 4.0
  - Indian salmon (Gurjali), Salil Kumar Mukherjee, CC BY-SA 4.0
  - Mangalorean seer fish, Hariprasad Shetty10, CC0
  - Mangrove red snapper, Dr. Raju Kasambe, CC BY-SA 4.0
  - Stolephorus indicus with Commerson's anchovy, Gihan Jayaweera, CC BY-SA 3.0
  - Kasimedu fish market (C1A4996, C1A5052), Sriram Jagannathan, CC BY-SA 4.0
  - Fish vendors in Chennai, Nigel's Europe & beyond, CC BY-SA 2.0
  - Fishing boats at sunrise, Uthandi; boat in the surf, Devaneri Mahabalipuram, Timothy A. Gonsalves, CC BY-SA 4.0
  - Chennai Marina beach fisherman, PlaneMad, CC BY-SA 2.5
  - Fish salesman, Royapuram fishing harbour, Vincent Paul, CC BY-SA 3.0
  - Marina beach catamaran, Nagesh Jayaraman, CC BY 2.0
  - Fish Fillet 1 (cleaning fish), NakigandaJ, CC BY-SA 4.0
  - South Indian fish curry with steamed rice, Chennai, Jen 0309, CC BY-SA 4.0
- Original WhatTheFish project: grouper and leatherjacket clips; grouper, trevally, kumara and leatherjacket photos.

Photos were resized and some cropped; videos were trimmed, re-encoded and muted.

## Map imagery
- Trip maps (`public/media/map/`, fetched by `scripts/map-tiles.mjs`): Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), CC BY 4.0. Tiles are unmodified; the map tints them and draws the GPS track on top.
