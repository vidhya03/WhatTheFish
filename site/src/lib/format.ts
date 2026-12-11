export const rupee = (n: number | null | undefined) => "₹" + Math.round(Number(n || 0)).toLocaleString("en-IN");
export const kg = (n: number | null | undefined) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return v < 1 && v > 0 ? Math.round(v * 1000) + " g" : v + " kg";
};
export const time = (t?: string | null) => (t ? new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—");
export const dateTime = (t?: string | null) =>
  t ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—";
export const day = (t?: string | null) => (t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

export function ago(t?: string | null) {
  if (!t) return "—";
  const s = (Date.now() - new Date(t).getTime()) / 1000;
  if (s < 0) { const m = Math.round(-s / 60); return m <= 1 ? "in a minute" : m < 60 ? `in ${m} min` : `in ${Math.round(m / 60)} h`; }
  if (s < 50) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export const initials = (n: string) => n.trim().slice(0, 1).toUpperCase();
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
