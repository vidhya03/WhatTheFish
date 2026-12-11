// Sample network for the WhatTheFish demo. Kuppams are real fishing villages on
// Chennai's ECR coast; people, boats, prices and purchase history are made up.

// Each point is on the kuppam's beach, just above the waterline in the satellite map (TripMap),
// so a trip's GPS track starts on the sand and heads straight out to sea.
export const KUPPAMS: [string, number, number][] = [
  ["Urur Kuppam", 13.0003, 80.2733],
  ["Thiruvanmiyur", 12.983, 80.2691],
  ["Kottivakkam", 12.9667, 80.2653],
  ["Palavakkam", 12.958, 80.2637],
  ["Neelankarai", 12.949, 80.2619],
  ["Injambakkam", 12.918, 80.2569],
];

// key, English name, wastage, fillet base price (₹/kg)
export const SPECIES: [string, string, number, number][] = [
  ["grouper", "Grouper", 0.6, 1000],
  ["seer", "Seer fish", 0.35, 1400],
  ["snapper", "Red snapper", 0.5, 800],
  ["trevally", "Trevally", 0.5, 700],
  ["barracuda", "Barracuda", 0.45, 750],
  ["pomfret", "Pomfret", 0.45, 1200],
  ["mackerel", "Mackerel", 0.45, 450],
  ["anchovy", "Anchovy", 0.4, 400],
  ["salmon", "Indian salmon", 0.4, 1100],
  ["leatherjacket", "Leatherjacket", 0.6, 500],
  ["kumara", "Torpedo scad", 0.55, 1600],
];

/** What WhatTheFish pays the boat per kg of whole fish: 75% of the fillet value of that kg, rounded to ₹10. */
export const boatRate = (base: number, wastage: number) => Math.round((base * (1 - wastage) * 0.75) / 10) * 10;
/** Share of the auction surplus (above the fixed price) that goes back to the fisherman. */
export const BONUS_SHARE = 0.5;

export const FISHERMEN: [string, string, string, string, string, string][] = [
  // id, name, boat id, boat name, kuppam, phone
  ["F1", "Murugan", "B1", "Kadal Rani", "Kottivakkam", "98400 11201"],
  ["F2", "Selvam", "B2", "Velankanni", "Urur Kuppam", "98400 11202"],
  ["F3", "Raja", "B3", "Thangam", "Palavakkam", "98400 11203"],
  ["F4", "Kumar", "B4", "Annai", "Injambakkam", "98400 11204"],
];

// id, name, area, channel(s), open to try, try qty, preference set on
export const CUSTOMERS: [string, string, string, string[], boolean, number, string][] = [
  ["C11", "Vidhya", "Thiruvanmiyur", ["App", "WhatsApp", "SMS", "Phone call"], false, 0, "2026-11-19"],
  ["C01", "Priya", "Adyar", ["WhatsApp"], false, 0, "2026-11-20"],
  ["C02", "Arjun", "Besant Nagar", ["App"], false, 0, "2026-11-21"],
  ["C03", "Lakshmi", "Thiruvanmiyur", ["Phone call"], false, 0, "2026-11-22"],
  ["C04", "Karthik", "Velachery", ["SMS"], false, 0, "2026-11-22"],
  ["C05", "Meena", "Palavakkam", ["WhatsApp"], true, 0.5, "2026-11-23"],
  ["C06", "Rahul", "OMR", ["App"], false, 0, "2026-11-24"],
  ["C07", "Divya", "Neelankarai", ["WhatsApp"], true, 0.5, "2026-11-25"],
  ["C08", "Suresh", "Injambakkam", ["Phone call"], false, 0, "2026-11-25"],
  ["C09", "Anitha", "Kottivakkam", ["SMS"], false, 0, "2026-11-26"],
  ["C10", "Vikram", "Adyar", ["App"], false, 0, "2026-11-27"],
];

// customer, species, min, max, any price, qty
export const WANTS: [string, string, number, number, boolean, number][] = [
  ["C11", "seer", 1200, 1600, false, 1], ["C11", "snapper", 800, 1000, false, 1], ["C11", "mackerel", 400, 600, false, 1],
  ["C11", "anchovy", 350, 500, false, 1], ["C11", "salmon", 1000, 1400, false, 1],
  ["C01", "grouper", 1000, 1500, false, 1], ["C02", "grouper", 0, 0, true, 0.5], ["C03", "grouper", 900, 1200, false, 1],
  ["C04", "grouper", 1100, 1400, false, 0.5], ["C05", "snapper", 700, 900, false, 0.5], ["C06", "seer", 0, 0, true, 1],
  ["C06", "grouper", 1000, 1300, false, 1], ["C08", "grouper", 950, 1100, false, 0.5], ["C09", "trevally", 600, 800, false, 1],
  ["C10", "snapper", 0, 0, true, 1],
];

// customer, species, times bought, rating
export const BOUGHT: [string, string, number, number][] = [
  ["C11", "seer", 6, 5], ["C01", "grouper", 3, 5], ["C03", "snapper", 2, 4], ["C06", "seer", 4, 5], ["C07", "grouper", 1, 5], ["C09", "trevally", 5, 4],
];

export const CHANNELS = ["App", "WhatsApp", "SMS", "Phone call"] as const;
export const STEP_MIN = 10; // notifications go out in channel order, 10 minutes apart, until the customer opens the app
export const GATE = 90; // below 90 freshness the catch is rejected
export const PORTION = 0.5;
export const TRIP_RULES = { minKm: 3, minHours: 2, maxHours: 18 };
export const SIM_HOURS = 5.5; // a demo trip shorter than the minimum is fast-forwarded to this

/** Real photos and clips shipped with the project (see THIRD_PARTY.md). */
export const MEDIA: Record<string, { img?: string; video?: string; poster?: string; label?: string }> = {
  grouper: { img: "/media/fish.jpg", video: "/media/catch.mp4", poster: "/media/catch-poster.jpg", label: "This grouper at the kuppam · 22 s" },
  kumara: { img: "/media/kumara.jpg" },
  trevally: { img: "/media/trevally.jpg" },
  leatherjacket: { img: "/media/leatherjacket.jpg", video: "/media/leatherjacket.mp4", poster: "/media/leatherjacket-poster.jpg", label: "This leatherjacket at the kuppam · 5 s" },
};

/** Pack sizes that are sold as fixed packs instead of by the kilo. */
export const PACKS: Record<string, { sizes: [number, number][]; note: string }> = {
  kumara: { sizes: [[0.2, 400], [0.5, 800]], note: "Boneless only. 200 g for ₹400 or 500 g for ₹800, depending on the season." },
};

export const PAY_METHODS = [
  { key: "upi", label: "UPI", sub: "Any UPI app or UPI ID" },
  { key: "card", label: "Card", sub: "Credit or debit card" },
  { key: "netbanking", label: "Net banking", sub: "All major banks" },
  { key: "wallet", label: "Wallet", sub: "Prepaid wallets" },
  { key: "cod", label: "Cash on delivery", sub: "Pay the Porter rider" },
] as const;
export type PayKey = (typeof PAY_METHODS)[number]["key"];
