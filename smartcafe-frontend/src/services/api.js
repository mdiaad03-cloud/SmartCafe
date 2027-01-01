import axios from "axios";
import { getToken, logout } from "./authService";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
});

// The guest's table session token, if this browser has one.
function getSessionToken() {
  try {
    return JSON.parse(localStorage.getItem("smartcafe_session"))?.sessionToken;
  } catch {
    return null;
  }
}

// Sends the admin token and the table session token with every request when there are any.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const sessionToken = getSessionToken();
  if (sessionToken) {
    config.headers["X-Session-Token"] = sessionToken;
  }
  return config;
});

// An expired or invalid admin token sends the admin back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : null;
    const isLogin = (error.config && error.config.url || "").includes("/api/auth/login");
    if (status === 401 && !isLogin && getToken()) {
      logout();
      if (window.location.pathname !== "/admin/login") {
        window.location.assign("/admin/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
