import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { CafeContext } from "./cafe";
import { CAFE_CLOSED_EVENT } from "../services/api";
import { getCafe } from "../services/guestService";
import { rememberCafeSlug, slugFromPath } from "../utils/guestSession";

// Loads the cafe's branding for the guest pages.
export function CafeProvider({ session, children }) {
  const { pathname } = useLocation();
  const slug = slugFromPath(pathname);
  const qrToken = /^\/table\/([^/]+)/.exec(pathname)?.[1] || null;

  const ownSession = session && (!slug || session.cafe?.slug === slug) && (!qrToken || session.qrToken === qrToken);
  // Until a scanned table has its session there is no way to know its cafe.
  const key = slug ? `slug:${slug}` : ownSession ? `session:${session.sessionToken}` : qrToken ? "" : "last";

  const [loaded, setLoaded] = useState({ key: null, cafe: null, missing: false });
  const [closedKey, setClosedKey] = useState(null);

  useEffect(() => {
    if (!key) {
      return;
    }
    let current = true;
    getCafe()
      .then((cafe) => {
        if (!current || !cafe) return;
        rememberCafeSlug(cafe.slug);
        setLoaded({ key, cafe, missing: false });
      })
      .catch((err) => {
        if (current && err?.response?.status === 404) setLoaded({ key, cafe: null, missing: true });
      });
    return () => {
      current = false;
    };
  }, [key]);

  useEffect(() => {
    const close = () => setClosedKey(key);
    window.addEventListener(CAFE_CLOSED_EVENT, close);
    return () => window.removeEventListener(CAFE_CLOSED_EVENT, close);
  }, [key]);

  const fresh = loaded.key === key;
  const cafe = (fresh && loaded.cafe) || (ownSession ? session.cafe : null) || null;
  const missing = fresh && loaded.missing && !cafe;
  // A 423 while scanning arrives before there is a key for the new cafe.
  const closed = cafe?.active === false || closedKey === key;

  const value = useMemo(() => ({ cafe, missing, closed }), [cafe, missing, closed]);

  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>;
}
