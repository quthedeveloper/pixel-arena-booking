import type { Booking, StationCategory } from "./types";

export const CATEGORY_LABELS: Record<StationCategory, string> = {
  ps5: "PS5",
  xbox: "Xbox",
  pc: "PC",
  vr: "VR",
  racing: "Racing",
};

export function money(amount: number): string {
  return `GH₵${amount.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
}

/** Local YYYY-MM-DD (not UTC — booking days are local days). */
export function toDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function nextDays(count: number): Date[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    return day;
  });
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("en-GB", { weekday: "short" });
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(value: string | Date): string {
  return new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function stationName(booking: Booking): string {
  return typeof booking.station === "string" ? "Station" : booking.station.name;
}

export function customerName(booking: Booking): string {
  return typeof booking.user === "string" ? "Customer" : booking.user.name;
}

export function customerEmail(booking: Booking): string {
  return typeof booking.user === "string" ? "" : booking.user.email;
}

export function statusLabel(status: Booking["status"]): string {
  switch (status) {
    case "in_session":
      return "In session";
    case "no_show":
      return "No-show";
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

export function paymentLabel(booking: Booking): string {
  const method = booking.paymentMethod === "mobile_money" ? "Mobile Money" : "Pay at desk";
  return `${method} · ${booking.paymentStatus}`;
}
