// Every real photo and video the site uses, with its source and licence.
// Photos: Wikimedia Commons (CC licences / CC0 / public domain) and the original
// WhatTheFish project. Videos: Mixkit (free licence), Wikimedia Commons and the
// original project. Full credits are listed on the CREDITS constant below and in
// THIRD_PARTY.md.

/** Product photo for each species: real fish, mostly from Indian fish markets. */
export const FISH_PHOTO: Record<string, string> = {
  grouper: "/media/fish.jpg",
  seer: "/media/fish/seer.jpg",
  snapper: "/media/fish/snapper.jpg",
  trevally: "/media/trevally.jpg",
  barracuda: "/media/fish/barracuda.jpg",
  pomfret: "/media/fish/pomfret.jpg",
  mackerel: "/media/fish/mackerel.jpg",
  anchovy: "/media/fish/anchovy.jpg",
  salmon: "/media/fish/salmon.jpg",
  leatherjacket: "/media/leatherjacket.jpg",
  kumara: "/media/kumara.jpg",
};

/** Real scenes from the Chennai coast. */
export const SCENE = {
  harbour: "/media/scene/harbour.jpg", // Kasimedu harbour, boats and a man cleaning his basket
  harbour2: "/media/scene/harbour-2.jpg", // Kasimedu, boats parked
  vendors: "/media/scene/vendors.jpg", // fish vendors in Chennai
  sunrise: "/media/scene/sunrise.jpg", // fishing boat at sunrise, Uthandi (ECR)
  silhouette: "/media/scene/silhouette.jpg", // boat silhouette on a gold sea, Uthandi
  silhouette2: "/media/scene/silhouette-2.jpg",
  launch: "/media/scene/launch.jpg", // boat launched through the surf, Mahabalipuram
  fisherman: "/media/scene/fisherman.jpg", // fisherman at Marina beach
  salesman: "/media/scene/salesman.jpg", // fish salesman, Royapuram harbour
  catamaran: "/media/scene/catamaran.jpg", // kattumaram on Marina beach
  cleaning: "/media/scene/fillet.jpg", // fish cut and cleaned by hand at a beach market
  curry: "/media/scene/curry.jpg", // South Indian fish curry with rice, Chennai
} as const;

/** Real footage: src + poster frame. All muted, looped, autoplayed when in view. */
export const VIDEO = {
  dawn: { src: "/media/sea-dawn.mp4", poster: "/media/sea-dawn.jpg" }, // boat on a calm dawn sea
  night: { src: "/media/sea-night.mp4", poster: "/media/sea-night.jpg" }, // boat lights at night
  sunset: { src: "/media/boat-sunset.mp4", poster: "/media/boat-sunset.jpg" }, // boat crossing a gold sunset
  bowl: { src: "/media/catch-bowl.mp4", poster: "/media/catch-bowl.jpg" }, // a bowl filling with fresh fish
  nets: { src: "/media/nets.mp4", poster: "/media/nets.jpg" }, // nets on the boat
  foam: { src: "/media/foam.mp4", poster: "/media/foam.jpg" }, // sea foam from above
  netThrow: { src: "/media/net-throw.mp4", poster: "/media/net-throw.jpg" }, // fisherman throwing his net, Andhra coast
  grouper: { src: "/media/catch.mp4", poster: "/media/catch-poster.jpg" }, // the grouper at the kuppam (original project)
  leatherjacket: { src: "/media/leatherjacket.mp4", poster: "/media/leatherjacket-poster.jpg" },
} as const;

export type Credit = { what: string; author: string; license: string; source: string };
export const CREDITS: Credit[] = [
  { what: "Dawn sea, night sea, sunset boat, bowl of fish, nets, sea foam (video)", author: "Mixkit", license: "Mixkit Free License", source: "https://mixkit.co/free-stock-video/fishing/" },
  { what: "Fisherman throwing his net, Mutyalammapalem Beach (video)", author: "Pratishkhedekar", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Fisherman_throwing_his_net,_Mutyalammapalem_Beach.webm" },
  { what: "Grouper and leatherjacket at the kuppam, grouper, trevally, kumara photos", author: "WhatTheFish (Vidhyadharan Deivamani)", license: "Apache-2.0 project", source: "https://github.com/vidhya03/WhatTheFish" },
  { what: "Barracuda in Salem fish market", author: "Thamizhpparithi Maari", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Barracuda_in_Salem_fish_market.jpg" },
  { what: "White pomfret", author: "Nithin bolar k", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:White_Pomfret.JPG" },
  { what: "Indian mackerel on a banana leaf", author: "Si Gam", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Jeunara_-_Rastrelliger_kanagurta_in_Aceh.jpg" },
  { what: "Indian salmon (gurjali)", author: "Salil Kumar Mukherjee", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Indian_Salmon_(Gurjali)_fish.jpg" },
  { what: "Seer fish", author: "Hariprasad Shetty10", license: "CC0", source: "https://commons.wikimedia.org/wiki/File:Mangalorean_Seer_fish.jpg" },
  { what: "Mangrove red snapper", author: "Dr. Raju Kasambe", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Mangrove_Red_Snapper_Lutjanus_argentimaculatus_01.jpg" },
  { what: "Indian anchovy", author: "Gihan Jayaweera", license: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Stolephorus_indicus_(larger_specimens)_with_commerson%27s_anchovy_(smaller_specimens)_in_a_lab.jpg" },
  { what: "Kasimedu fish market and harbour", author: "Sriram Jagannathan", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:C1A4996.jpg" },
  { what: "Fish vendors in Chennai", author: "Nigel's Europe & beyond", license: "CC BY-SA 2.0", source: "https://commons.wikimedia.org/wiki/File:Fish_vendors_in_Chennai,_India_(14202928317).jpg" },
  { what: "Fishing boats at sunrise, Uthandi, and boat in the surf, Mahabalipuram", author: "Timothy A. Gonsalves", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Fishing_Boat_Sunrise_Uthandi_TN_Feb21_A7C_00093.jpg" },
  { what: "Fisherman at Marina beach", author: "PlaneMad", license: "CC BY-SA 2.5", source: "https://commons.wikimedia.org/wiki/File:Chennai_marina_beach_fisherman.jpg" },
  { what: "Fish salesman, Royapuram harbour", author: "Vincent Paul", license: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Fish_Salesman_Royapuram_Fishing_Harbour_(124451929).jpeg" },
  { what: "Kattumaram on Marina beach", author: "Nagesh Jayaraman", license: "CC BY 2.0", source: "https://commons.wikimedia.org/wiki/File:Marina_Beach_Catamaran_2009.jpg" },
  { what: "Cleaning fish by hand", author: "NakigandaJ", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Fish_Fillet_1.jpg" },
  { what: "South Indian fish curry with rice, Chennai", author: "Jen 0309", license: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:South_Indian_Fish_Curry_with_Steamed_Rice-Chennai-TamilNadu-DSC0001.jpg" },
  { what: "Satellite map of the ECR coast (Sentinel-2 cloudless 2016, contains modified Copernicus Sentinel data 2016)", author: "EOX IT Services GmbH", license: "CC BY 4.0", source: "https://s2maps.eu" },
];
