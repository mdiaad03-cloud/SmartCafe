// Pulls the table token out of whatever a QR code (or a person) gives us:
//   https://smartcafe.app/table/<token>   ->  <token>
//   <token>                               ->  <token>
export function extractQrToken(text) {
  if (!text) {
    return null;
  }

  const value = String(text).trim();

  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    const match = url.pathname.match(/\/table\/([^/]+)\/?$/);
    if (!match || !["https:", "http:"].includes(url.protocol)) return null;
    const token = decodeURIComponent(match[1]);
    return /^[A-Za-z0-9-]{8,}$/.test(token) ? token : null;
  } catch {
    // Not a URL, so it may be a bare token.
  }

  return /^[A-Za-z0-9-]{8,}$/.test(value) ? value : null;
}

// The link that is printed inside a table's QR code.
export function buildTableUrl(qrToken, base) {
  const root = (base || import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/+$/, "");
  return `${root}/table/${qrToken}`;
}
