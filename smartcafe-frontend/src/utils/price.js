const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export const MAX_PRICE = 100000;

// Turns what an owner types (Latin or Arabic digits) into a price.
// Returns {value} or {error: i18nKey}.
export function parsePrice(text) {
  const normalized = String(text)
    .trim()
    .replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d))
    .replace(/[۰-۹]/g, (d) => PERSIAN_DIGITS.indexOf(d))
    .replace(/٫/g, ".");

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { error: "admin.errPriceFormat" };
  }

  const value = Number(normalized);

  if (value <= 0) {
    return { error: "admin.errPriceZero" };
  }

  return value > MAX_PRICE ? { error: "admin.errPriceMax" } : { value };
}
