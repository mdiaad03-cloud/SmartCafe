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
// Starts an ACTIVE session for a table or returns the existing one.
export async function startSession(tableId, signal) {
  const response = await api.post(`/api/session/start/${tableId}`, null, { signal });
  return response.data;
}
// Gets the current ACTIVE session for a table.
export async function getActiveSession(tableId, signal) {
  const response = await api.get(`/api/session/active/${tableId}`, { signal });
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
