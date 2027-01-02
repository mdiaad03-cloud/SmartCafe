// The backend sends UTC timestamps, sometimes without the "Z".
export function parseOrderDate(value) {
  if (!value) {
    return new Date(NaN);
  }

  const trimmed = String(value).trim().replace(/(\.\d{3})\d+/, "$1");
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed) ? trimmed : `${trimmed}Z`;
  return new Date(normalized);
}

export function formatTime(value, locale = []) {
  const date = parseOrderDate(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}
