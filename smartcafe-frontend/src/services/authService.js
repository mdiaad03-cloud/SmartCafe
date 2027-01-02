import api from "./api";
import { readStorage, removeStorage, writeStorage } from "../utils/storage";

const TOKEN_KEY = "smartcafe_token";
const ROLE_KEY = "smartcafe_role";
const EMAIL_KEY = "smartcafe_email";
const NAME_KEY = "smartcafe_user_name";
const CAFE_KEY = "smartcafe_staff_cafe";
const AUTH_KEYS = [TOKEN_KEY, ROLE_KEY, EMAIL_KEY, NAME_KEY, CAFE_KEY];
// The platform owner's own sign-in, kept while inside a cafe's dashboard for support.
const SUPPORT_KEY = "smartcafe_platform_session";

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
export const BOOKING_ROLES = ["ADMIN", "SUPER_ADMIN", "CASHIER"];
export const STAFF_ROLES = ["ADMIN", "SUPER_ADMIN", "CASHIER", "BARISTA"];
export const SUPER_ROLES = ["SUPER_ADMIN"];

// Reads the "exp" claim of a JWT. Returns true when it already passed.
function isTokenExpired(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const { exp } = JSON.parse(atob(padded));
    return typeof exp === "number" && exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

// Keeps what the server answered (AuthView). /me has no token, so the old one stays.
export function saveAuth(view) {
  if (view.token) writeStorage(TOKEN_KEY, view.token);
  writeStorage(ROLE_KEY, view.role);
  writeStorage(EMAIL_KEY, view.email);
  writeStorage(NAME_KEY, view.name || "");
  if (view.cafe) writeStorage(CAFE_KEY, JSON.stringify(view.cafe));
}

export async function login(email, password) {
  const { data } = await api.post("/api/auth/login", { email: email.trim(), password });
  removeStorage(SUPPORT_KEY);
  saveAuth(data);
  return data;
}

export async function fetchMe(signal) {
  const token = getToken();
  const { data } = await api.get("/api/auth/me", { signal });
  // A late answer must not write one account over another (entering or leaving support).
  if (getToken() === token) saveAuth(data);
  return data;
}

export async function updateProfile(name) {
  const { data } = await api.put("/api/auth/profile", { name });
  saveAuth(data);
  return data;
}

export async function changePassword(currentPassword, newPassword) {
  const { data } = await api.post("/api/auth/change-password", { currentPassword, newPassword });
  saveAuth(data);
  return data;
}

export function logout() {
  [...AUTH_KEYS, SUPPORT_KEY].forEach((key) => removeStorage(key));
}

export const isSupport = () => readStorage(SUPPORT_KEY) !== null;

export function startSupport(view) {
  // Already inside a cafe: the backup is still the platform owner's.
  if (!isSupport()) {
    const backup = JSON.stringify(Object.fromEntries(AUTH_KEYS.map((key) => [key, readStorage(key)])));
    if (!writeStorage(SUPPORT_KEY, backup)) throw new Error("could not keep the platform session");
  }
  saveAuth(view);
}

// Synchronous, so a 401 handler can restore before it leaves the page.
export function leaveSupport() {
  let backup = null;
  try {
    backup = JSON.parse(readStorage(SUPPORT_KEY));
  } catch {
    // Broken backup: sign out below.
  }
  if (!backup?.[TOKEN_KEY]) {
    logout();
    return;
  }
  AUTH_KEYS.forEach((key) => (typeof backup[key] === "string" ? writeStorage(key, backup[key]) : removeStorage(key)));
  removeStorage(SUPPORT_KEY);
}

export function getToken() {
  return readStorage(TOKEN_KEY);
}

export function getEmail() {
  return readStorage(EMAIL_KEY);
}

// "" when nobody typed a real name: seeded accounts are called "Admin".
export function getUserName() {
  const name = (readStorage(NAME_KEY) || "").trim();
  return name.toLowerCase() === "admin" ? "" : name;
}

export function getCafeStatus() {
  try {
    return JSON.parse(readStorage(CAFE_KEY));
  } catch {
    return null;
  }
}

// The signed-in role, or null when there is no usable token. The server is the real guard.
export function getRole() {
  const token = getToken();
  return token && !isTokenExpired(token) ? readStorage(ROLE_KEY) : null;
}

export const hasRole = (roles) => roles.includes(getRole());

export const isAdmin = () => hasRole(ADMIN_ROLES);
