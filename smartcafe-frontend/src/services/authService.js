import api from "./api";

const TOKEN_KEY = "smartcafe_token";
const ROLE_KEY = "smartcafe_role";
const EMAIL_KEY = "smartcafe_email";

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

// Logs the admin in and keeps the token for the next requests.
export async function login(email, password) {
  const response = await api.post("/api/auth/login", { email: email.trim(), password });
  const { token, role } = response.data;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
  localStorage.setItem(EMAIL_KEY, response.data.email);
  return response.data;
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(EMAIL_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getEmail() {
  return localStorage.getItem(EMAIL_KEY);
}

export function isAdmin() {
  const token = getToken();
  return Boolean(token) && !isTokenExpired(token) && localStorage.getItem(ROLE_KEY) === "ADMIN";
}
