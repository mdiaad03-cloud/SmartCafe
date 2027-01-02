import api from "./api";

const TOKEN_KEY = "smartcafe_token";
const ROLE_KEY = "smartcafe_role";
const EMAIL_KEY = "smartcafe_email";
const NAME_KEY = "smartcafe_user_name";
const CAFE_KEY = "smartcafe_staff_cafe";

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
  if (view.token) localStorage.setItem(TOKEN_KEY, view.token);
  localStorage.setItem(ROLE_KEY, view.role);
  localStorage.setItem(EMAIL_KEY, view.email);
  localStorage.setItem(NAME_KEY, view.name || "");
  if (view.cafe) localStorage.setItem(CAFE_KEY, JSON.stringify(view.cafe));
}

export async function login(email, password) {
  const { data } = await api.post("/api/auth/login", { email: email.trim(), password });
  saveAuth(data);
  return data;
}

export async function fetchMe(signal) {
  const { data } = await api.get("/api/auth/me", { signal });
  saveAuth(data);
  return data;
}

export async function changePassword(currentPassword, newPassword) {
  const { data } = await api.post("/api/auth/change-password", { currentPassword, newPassword });
  saveAuth(data);
  return data;
}

export function logout() {
  [TOKEN_KEY, ROLE_KEY, EMAIL_KEY, NAME_KEY, CAFE_KEY].forEach((key) => localStorage.removeItem(key));
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getEmail() {
  return localStorage.getItem(EMAIL_KEY);
}

export function getCafeStatus() {
  try {
    return JSON.parse(localStorage.getItem(CAFE_KEY));
  } catch {
    return null;
  }
}

// The signed-in role, or null when there is no usable token. The server is the real guard.
export function getRole() {
  const token = getToken();
  return token && !isTokenExpired(token) ? localStorage.getItem(ROLE_KEY) : null;
}

export const hasRole = (roles) => roles.includes(getRole());

export const isAdmin = () => hasRole(ADMIN_ROLES);
