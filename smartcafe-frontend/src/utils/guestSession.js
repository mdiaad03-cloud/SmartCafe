const SESSION_KEY = "smartcafe_session";
const SLUG_KEY = "smartcafe_cafe_slug";

export function readStoredSession() {
  try {
    const stored = JSON.parse(localStorage.getItem(SESSION_KEY));
    // A session saved without a token is stale: the backend would reject it.
    return stored && stored.sessionToken ? stored : null;
  } catch {
    return null;
  }
}

export function storeSession(session) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    rememberCafeSlug(session.cafe?.slug);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function rememberCafeSlug(slug) {
  if (slug) {
    localStorage.setItem(SLUG_KEY, slug);
  }
}

// Staff pages use the staff token; everything else is a guest page.
export const isStaffPath = (path = window.location.pathname) => /^\/(dashboard|super)(\/|$)/.test(path);

export function slugFromPath(path = window.location.pathname) {
  const match = /^\/c\/([^/]+)/.exec(path);
  try {
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    // A broken escape such as /c/%E0 is just not a cafe.
    return null;
  }
}

// The cafe this browser is looking at: the URL wins, then the table session, then the last one seen.
export function getCafeSlug(path) {
  return slugFromPath(path) || readStoredSession()?.cafe?.slug || localStorage.getItem(SLUG_KEY) || null;
}
