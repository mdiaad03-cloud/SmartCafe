import api from "./api";

// The cafe of the signed-in user, readable by every staff role.
export async function getCafe(signal) {
  const { data } = await api.get("/api/cafe", { signal });
  return data;
}

export async function getSettings(signal) {
  const { data } = await api.get("/api/cafe/settings", { signal });
  return data;
}

export async function saveSettings(settings) {
  const { data } = await api.put("/api/cafe/settings", settings);
  return data;
}
