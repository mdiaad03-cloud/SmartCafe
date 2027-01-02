import api from "./api";
import { logout, saveAuth } from "./authService";

// Creates the cafe and its owner, then stays signed in as that owner.
export async function signup(form) {
  const { data } = await api.post("/api/signup", form);
  logout();
  saveAuth(data);
  return data;
}
