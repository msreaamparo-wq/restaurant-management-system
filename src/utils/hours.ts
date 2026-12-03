import type { BusinessHours, WeekKey } from "@/types/database";
import { TIMEZONE } from "./format";

export const WEEK: { key: WeekKey; label: string }[] = [
  { key: "mon", label: "Monday" }, { key: "tue", label: "Tuesday" }, { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" }, { key: "fri", label: "Friday" }, { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

function to12h(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return m ? `${hh}:${String(m).padStart(2, "0")} ${suffix}` : `${hh} ${suffix}`;
}

export function formatRange(open: string, close: string) {
  return `${to12h(open)} – ${to12h(close)}`;
}

/** "Open now · until 9 PM" style status computed in Manila time. */
export function openStatus(hours: BusinessHours | undefined, now = new Date()): { open: boolean; text: string } {
  if (!hours) return { open: false, text: "" };
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")!.value.toLowerCase().slice(0, 3) as WeekKey;
  const hh = parts.find((p) => p.type === "hour")!.value.replace("24", "00");
  const mm = parts.find((p) => p.type === "minute")!.value;
  const cur = `${hh}:${mm}`;
  const today = hours[wd];
  if (today && !today.closed && cur >= today.open && cur < today.close) {
    return { open: true, text: `Open now, until ${to12h(today.close)}` };
  }
  if (today && !today.closed && cur < today.open) return { open: false, text: `Opens today at ${to12h(today.open)}` };
  const idx = WEEK.findIndex((d) => d.key === wd);
  for (let i = 1; i <= 7; i++) {
    const d = WEEK[(idx + i) % 7];
    const h = hours[d.key];
    if (h && !h.closed) return { open: false, text: `Closed now. Opens ${i === 1 ? "tomorrow" : d.label} at ${to12h(h.open)}` };
  }
  return { open: false, text: "Closed" };
}
