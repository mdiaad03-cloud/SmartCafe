import api from "./api";

export async function getCafe() {
  const response = await api.get("/api/cafe");
  return response.data;
}

// The whole table session's bill.
export async function getBill(signal) {
  const response = await api.get("/api/session/bill", { signal });
  return response.data;
}

// type: WAITER or BILL.
export async function callTable(type) {
  const response = await api.post("/api/service-requests", { type });
  return response.data;
}
