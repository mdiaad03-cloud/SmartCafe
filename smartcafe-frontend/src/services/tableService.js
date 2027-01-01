import api from "./api";
// Fetches all cafe tables.
export async function getTables(signal) {
  const response = await api.get("/api/tables", { signal });
  return response.data;
}
// Resolves a QR token to a cafe table.
export async function getTableByToken(qrToken, signal) {
  const response = await api.get(`/api/tables/${qrToken}`, { signal });
  return response.data;
}
// Starts an ACTIVE session for the scanned table or returns the existing one.
export async function startSession(qrToken, signal) {
  const response = await api.post(`/api/session/start/${encodeURIComponent(qrToken)}`, null, { signal });
  return response.data;
}
// Fetches every table with its QR token (admin).
export async function getTableQrCodes(signal) {
  const response = await api.get("/api/tables/qr-codes", { signal });
  return response.data;
}
// Creates a new cafe table; the backend generates its QR token (admin).
export async function addTable(table, signal) {
  const payload = { number: table.number, seats: table.seats, status: "AVAILABLE" };
  const response = await api.post("/api/tables/addTable", payload, { signal });
  return response.data;
}
// Ends the ACTIVE session of a table and frees it (staff).
export async function endSession(tableId, signal) {
  const response = await api.put(`/api/session/end/${tableId}`, null, { signal });
  return response.data;
}
