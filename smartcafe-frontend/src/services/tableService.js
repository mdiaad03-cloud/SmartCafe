import api from "./api";
// Fetches all cafe tables.
export async function getTables(signal) {
  const response = await api.get("/api/tables", { signal });
  return response.data;
}
// Resolves a QR token to a cafe table.
export async function getTableByToken(qrToken, signal) {
  const response = await api.get(`/api/tables/${encodeURIComponent(qrToken)}`, { signal });
  return response.data;
}
// Starts an ACTIVE session for the scanned table or returns the existing one.
export async function startSession(qrToken, signal) {
  const response = await api.post(`/api/session/start/${encodeURIComponent(qrToken)}`, null, { signal });
  return response.data;
}
// Joins an open table session using its current 4-digit code.
export async function startSessionByCode(tableId, code) {
  const response = await api.post("/api/session/start-by-code", { tableId, code });
  return response.data;
}
// Starts or joins the built-in Table 1 demo session (demo cafe only).
export async function startDemoSession() {
  const response = await api.post("/api/session/demo");
  return response.data;
}
// Fetches the current 4-digit code of every open table (cashier and owner).
export async function getTableCodes(signal) {
  const response = await api.get("/api/session/codes", { signal });
  return response.data;
}
// Opens a table for guests, or returns the code of its open session (cashier and owner).
export async function openTable(tableId) {
  const response = await api.post(`/api/session/open/${tableId}`);
  return response.data;
}
// Fetches every table with its QR token (admin).
export async function getTableQrCodes(signal) {
  const response = await api.get("/api/tables/qr-codes", { signal });
  return response.data;
}
// Creates a new cafe table; the backend generates its QR token (admin).
export async function addTable(table, signal) {
  const payload = { number: table.number, seats: table.seats };
  const response = await api.post("/api/tables/addTable", payload, { signal });
  return response.data;
}
// Ends the ACTIVE session of a table and frees it (staff). The backend refuses
// a table with unpaid orders unless force is true.
export async function endSession(tableId, signal, force = false) {
  const response = await api.put(`/api/session/end/${tableId}`, null, { signal, params: { force } });
  return response.data;
}

export async function updateTable(tableId, table, signal) {
  const response = await api.put(`/api/tables/${tableId}`, { number: table.number, seats: table.seats }, { signal });
  return response.data;
}

// Archives the table.
export async function deleteTable(tableId, signal) {
  await api.delete(`/api/tables/${tableId}`, { signal });
}

// Gives the table a new QR token; the old printed code stops working.
export async function rotateQr(tableId, signal) {
  const response = await api.post(`/api/tables/${tableId}/rotate-qr`, null, { signal });
  return response.data;
}
