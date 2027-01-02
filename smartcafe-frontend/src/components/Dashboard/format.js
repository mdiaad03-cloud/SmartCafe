import { dayMonthYear } from "../../utils/date";
import { parseOrderDate } from "../../utils/time";

const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

// Latin digits in both languages.
export const formatMoney = (value) => money.format(Number(value) || 0);

// "01012345678" -> "201012345678", the form wa.me wants.
export function waNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return "";
  return digits.startsWith("0") ? `2${digits}` : digits;
}

export function waLink(phone, text) {
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${waNumber(phone)}${query}`;
}

// The link to the people behind the platform, or null when no number is configured.
export function supportLink(text) {
  const number = waNumber(import.meta.env.VITE_SUPPORT_WHATSAPP);
  return number ? waLink(number, text) : null;
}

const cairoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });

// "01/06/2030 14:05" in Cairo.
export function cairoDateTime(value) {
  const date = parseOrderDate(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" });
  return `${dayMonthYear(cairoDay.format(date))} ${time}`;
}

// A business day runs from 05:00 to 05:00 in Cairo.
export const businessDate = (now = new Date()) => cairoDay.format(new Date(now.getTime() - 5 * 3600 * 1000));

export function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000);
}

export function minutesSince(value, now = Date.now()) {
  const time = parseOrderDate(value).getTime();
  return Number.isNaN(time) ? 0 : Math.max(0, Math.floor((now - time) / 60000));
}

export const publicOrigin = () => (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/+$/, "");
