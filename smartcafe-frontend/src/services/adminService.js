import api from "./api";

export async function getOverview(signal) {
  const { data } = await api.get("/api/admin/overview", { signal });
  return data;
}

export async function getCafes(query, signal) {
  const { data } = await api.get("/api/admin/cafes", { params: query ? { query } : {}, signal });
  return data;
}

// Answers {cafe, email, password}; the password is never available again.
export async function createCafe({ cafeName, ownerName, phone, email, plan }) {
  const { data } = await api.post("/api/admin/cafes", { cafeName, ownerName, phone, email, plan });
  return data;
}

// A new password for the owner, or a new owner when the cafe has none. Answers {email, password}.
export async function giveOwnerAccess(id, { ownerName, email } = {}) {
  const { data } = await api.post(`/api/admin/cafes/${id}/owner-access`, { ownerName, email });
  return data;
}

export async function getActivity(id, signal) {
  const { data } = await api.get(`/api/admin/cafes/${id}/activity`, { signal });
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

// A one-hour sign-in to the cafe's dashboard; the server records every visit.
export async function enterCafe(id) {
  const { data } = await api.post(`/api/admin/cafes/${id}/support`);
  return data;
}

export async function getSupportEntries(id, signal) {
  const { data } = await api.get(`/api/admin/cafes/${id}/support`, { signal });
  return data;
}
