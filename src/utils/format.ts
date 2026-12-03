import type { OrderStatus, PaymentStatus, ReservationStatus } from "@/types/database";

export const TIMEZONE = "Asia/Manila";

export function money(value: number | string | null | undefined, currency = "PHP"): string {
  const n = typeof value === "string" ? Number(value) : value ?? 0;
  return new Intl.NumberFormat("en-PH", { style: "currency", currency, minimumFractionDigits: 2 }).format(n);
}

export function dateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: TIMEZONE, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));
}

export function dateOnly(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TIMEZONE, weekday: "short", month: "short", day: "numeric", year: "numeric" })
    .format(new Date(iso));
}

export function timeOnly(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** YYYY-MM-DD for "today" in Manila. */
export function manilaToday(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(d);
}

/** Combine a Manila-local date and HH:MM time into an ISO instant (Manila is UTC+8, no DST). */
export function manilaToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00+08:00`).toISOString();
}

export function timeAgo(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return dateOnly(iso);
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "Waiting for confirmation", confirmed: "Confirmed", preparing: "Preparing",
  ready: "Ready", out_for_delivery: "Out for delivery", completed: "Completed",
  cancelled: "Cancelled", rejected: "Rejected",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: "Unpaid", pending_verification: "Checking proof", paid: "Paid", failed: "Not verified", refunded: "Refunded",
};

export const reservationStatusLabel: Record<ReservationStatus, string> = {
  pending: "Requested", confirmed: "Confirmed", seated: "Seated", completed: "Completed",
  cancelled: "Cancelled", rejected: "Declined",
};

export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
