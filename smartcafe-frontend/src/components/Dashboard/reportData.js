import ar from "../../i18n/owner.ar";
import { dayMonthYear } from "../../utils/date";
import { addDays, daysBetween, formatMoney } from "./format";

export const PRESETS = ["today", "yesterday", "week", "month", "custom"];
export const MAX_DAYS = 92;

export function presetRange(preset, today) {
  if (preset === "yesterday") return { from: addDays(today, -1), to: addDays(today, -1) };
  if (preset === "week") return { from: addDays(today, -6), to: today };
  if (preset === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: today, to: today };
}

export function validRange(from, to) {
  return Boolean(from && to) && daysBetween(from, to) >= 0 && daysBetween(from, to) < MAX_DAYS;
}

// Percentage change against the previous period, or null when it had nothing.
export function change(current, previous) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

// Every day of the period, including the quiet ones.
export function daySeries({ from, to, byDay = [] }) {
  const totals = new Map(byDay.map((d) => [d.date, d.total]));
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => {
    const day = addDays(from, i);
    return { name: dayMonthYear(day), label: String(Number(day.slice(8))), value: totals.get(day) || 0 };
  });
}

// Hours in business-day order (5 am first), trimmed to the busy stretch.
export function hourSeries(byHour = []) {
  const counts = new Map(byHour.map((h) => [h.hour, h.count]));
  const hours = Array.from({ length: 24 }, (_, i) => (i + 5) % 24);
  const first = hours.findIndex((h) => counts.get(h));
  if (first < 0) return [];
  const last = hours.length - 1 - [...hours].reverse().findIndex((h) => counts.get(h));
  return hours.slice(first, last + 1).map((h) => ({ name: `${String(h).padStart(2, "0")}:00`, label: String(h), value: counts.get(h) || 0 }));
}

// The message sent on WhatsApp is always Arabic.
export function summaryText(report, cafeName) {
  const word = (key, vars = {}) => ar[`own.${key}`].replace(/\{(\w+)\}/g, (m, name) => vars[name] ?? m);
  const egp = (value) => `${formatMoney(value)} ${word("egp")}`;
  const period =
    report.from === report.to
      ? dayMonthYear(report.from)
      : `${word("rep.from")} ${dayMonthYear(report.from)} ${word("rep.to")} ${dayMonthYear(report.to)}`;

  const lines = [
    `*${word("rep.title")}${cafeName ? ` ${cafeName}` : ""}*`,
    period,
    "",
    `${word("rep.revenue")}: ${egp(report.revenue)}`,
    ...(typeof report.profit === "number" ? [`${word("rep.profit")}: ${egp(report.profit)}`] : []),
    `${word("rep.orders")}: ${report.ordersCount}`,
    `${word("rep.average")}: ${egp(report.averageOrder)}`,
    `${word("rep.unpaid")}: ${egp(report.unpaidTotal)}`,
    `${word("rep.cancelled")}: ${report.cancelledCount} (${egp(report.cancelledTotal)})`,
  ];
  if (report.byMethod?.length) {
    lines.push("", `*${word("rep.methods")}*`);
    report.byMethod.forEach((m) => lines.push(`${ar[`own.method.${m.method}`] || m.method}: ${egp(m.total)}`));
  }
  if (report.topItems?.length) {
    lines.push("", `*${word("rep.top")}*`);
    report.topItems.slice(0, 5).forEach((item, i) => lines.push(`${i + 1}. ${item.nameAr || item.name} × ${item.quantity}`));
  }
  return lines.join("\n");
}
