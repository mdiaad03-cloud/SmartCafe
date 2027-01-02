import api from "./api";

export async function getSummary(from, to, signal) {
  const { data } = await api.get("/api/reports/summary", { params: { from, to }, signal });
  return data;
}

// Fetched with the staff token, so a plain link would not work.
export async function getOrdersCsv(from, to) {
  const { data } = await api.get("/api/reports/orders.csv", { params: { from, to }, responseType: "blob" });
  return data;
}
