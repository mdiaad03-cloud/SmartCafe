import api from "./api";
import { saveAuth } from "./authService";

// Creates the cafe and its owner, then stays signed in as that owner.
export async function signup(form) {
  const { data } = await api.post("/api/signup", form);
  saveAuth(data);
  return data;
}
