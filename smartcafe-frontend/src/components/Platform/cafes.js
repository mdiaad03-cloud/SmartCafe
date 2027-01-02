import { parseOrderDate } from "../../utils/time";
import { dayMonthYear } from "../../utils/date";

export const MRR_GOAL = 20000;
export const PLAN_PRICE = { BASIC: 299, PRO: 599 };
const DEMO_ID = 1;
const WEEK = 7 * 24 * 3600 * 1000;
const FEW_DAYS = 3;
const REMIND_DAYS = 7;

// The platform's own cafe, used for demos. It never pays and never expires.
export const isDemo = (cafe) => cafe.id === DEMO_ID;

export function cafeState(cafe) {
  if (isDemo(cafe)) return "DEMO";
  if (cafe.status === "SUSPENDED") return "SUSPENDED";
  if (!cafe.active) return "EXPIRED";
  return cafe.trial ? "TRIAL" : "ACTIVE";
}

// An older server does not send `hasOwner`; only an explicit false means nobody can log in.
export const hasOwner = (cafe) => cafe.hasOwner !== false;

export const cafeName = (cafe, lang) => (lang === "ar" && cafe.nameAr) || cafe.name || cafe.nameAr || "";

export const shortDate = (value) => dayMonthYear(String(value || "").slice(0, 10));

// The i18n key and number for the days left, or null when there is no end date.
export function daysLeftText(cafe) {
  const n = cafe.daysLeft;
  if (isDemo(cafe) || typeof n !== "number") return null;
  if (n === 0) return ["own.super.lastDay"];
  return n > 0 ? ["own.super.daysLeft", { n }] : ["own.super.daysOver", { n: -n }];
}

// The i18n key and values of the WhatsApp reminder, from a week before the end; null when it is not time yet.
export function renewalText(cafe, lang) {
  const n = cafe.daysLeft;
  if (isDemo(cafe) || !(n <= REMIND_DAYS)) return null;
  const name = cafeName(cafe, lang);
  return [n < 0 ? "own.super.remindEnded" : "own.super.remindSoon", { owner: cafe.ownerName || name, cafe: name, n }];
}

const olderThanWeek = (value, now) => now - parseOrderDate(value).getTime() > WEEK;

// The most urgent reason to follow a cafe up, or null: {rank, text: [key, vars], dot}.
export function attention(cafe, now = Date.now()) {
  if (isDemo(cafe)) return null;
  const state = cafeState(cafe);
  if (!hasOwner(cafe)) return { rank: 0, text: ["own.super.needOwner"], dot: "bg-coral" };
  if (state === "SUSPENDED" || state === "EXPIRED") return { rank: 1, text: [`own.super.${state}`], dot: "bg-coral" };
  if (typeof cafe.daysLeft === "number" && cafe.daysLeft <= FEW_DAYS) return { rank: 2, text: daysLeftText(cafe), dot: "bg-brand" };
  if (olderThanWeek(cafe.createdAt, now) && (!cafe.lastOrderAt || olderThanWeek(cafe.lastOrderAt, now))) {
    return { rank: 3, text: ["own.super.needOrders"], dot: "bg-muted" };
  }
  return null;
}

export function attentionList(cafes, now) {
  return cafes
    .map((cafe) => ({ cafe, reason: attention(cafe, now) }))
    .filter((row) => row.reason)
    .sort((a, b) => a.reason.rank - b.reason.rank);
}

export function searchCafes(cafes, query) {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return cafes;
  return cafes.filter((cafe) =>
    [cafe.slug, cafe.name, cafe.nameAr, cafe.phone, cafe.ownerName, cafe.ownerEmail].some((text) => text?.toLowerCase().includes(wanted))
  );
}

export const demoLast = (cafes) => [...cafes].sort((a, b) => isDemo(a) - isDemo(b));
