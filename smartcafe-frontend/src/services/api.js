import axios from "axios";
import { getToken, isSupport, leaveSupport, logout } from "./authService";
import { getCafeSlug, isStaffPath, readStoredSession, slugFromPath } from "../utils/guestSession";

export { assetUrl } from "../utils/assets";
export { isStaffPath };

// Fired when the backend says the cafe is not accepting orders (423).
export const CAFE_CLOSED_EVENT = "smartcafe:cafe-closed";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
});

// Staff pages send only the staff token; guest pages send only the table session and the cafe.
api.interceptors.request.use((config) => {
  // Bound reads on stalled connections without replaying any writes.
  if (config.method === "get" && !config.timeout) config.timeout = 12000;
  if (isStaffPath()) {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  }

  const session = readStoredSession();
  const urlSlug = slugFromPath();
  // The backend trusts the session before the slug, so another cafe's menu must not get this session.
  if (session && (!urlSlug || session.cafe?.slug === urlSlug)) {
    config.headers["X-Session-Token"] = session.sessionToken;
  }
  const slug = getCafeSlug();
  if (slug) {
    config.headers["X-Cafe"] = slug;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : null;
    if (status === 423) {
      window.dispatchEvent(new Event(CAFE_CLOSED_EVENT));
    }
    const isLogin = (error.config?.url || "").includes("/api/auth/login");
    // An expired or invalid staff token goes back to the login page.
    // A request still in flight from another sign-in must not end the current one.
    const sent = error.config?.headers?.Authorization;
    const stale = Boolean(sent) && sent !== `Bearer ${getToken()}`;
    if (status === 401 && !isLogin && !stale && isStaffPath()) {
      if (isSupport()) {
        leaveSupport();
        window.location.assign("/super");
      } else {
        logout();
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
