import api from "./api";

export async function getOverview(signal) {
  const { data } = await api.get("/api/admin/overview", { signal });
  return data;
}

export async function getCafes(query, signal) {
  const { data } = await api.get("/api/admin/cafes", { params: query ? { query } : {}, signal });
  return data;
}

export async function updateCafe(id, { status, plan }) {
  const { data } = await api.put(`/api/admin/cafes/${id}`, { status, plan });
  return data;
}

export async function recordPayment(id, { months, amount, method, note }) {
  const { data } = await api.post(`/api/admin/cafes/${id}/payments`, { months, amount, method, note });
  return data;
}

export async function getPayments(id, signal) {
  const { data } = await api.get(`/api/admin/cafes/${id}/payments`, { signal });
  return data;
}
