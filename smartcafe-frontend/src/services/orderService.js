import api from "./api";
// Creates an order from the active table session's cart.
export async function createOrder(tableId, signal) {
  const response = await api.post(`/api/orders/create/${tableId}`, null, { signal });
  return response.data;
}
// Fetches all orders from the backend.
export async function getOrders(signal) {
  const response = await api.get("/api/orders", { signal });
  return response.data;
}
// Fetches one order (guest: needs the table session token).
export async function getOrder(orderId, signal) {
  const response = await api.get(`/api/orders/${orderId}`, { signal });
  return response.data;
}
// Fetches all OrderItems for a specific order.
export async function getOrderItems(orderId, signal) {
  const response = await api.get(`/api/orders/${orderId}/items`, { signal });
  return response.data;
}
// Updates the status of an order.
export async function updateOrderStatus(orderId, status, signal) {
  const response = await api.put(`/api/orders/${orderId}/status`, null, {
    params: { status },
    signal,
  });
  return response.data;
}
// Asks the staff to take payment; the order stays unpaid until they confirm.
export async function payOrder(orderId, method, signal) {
  const response = await api.post(`/api/orders/${orderId}/pay`, null, {
    params: { method },
    signal,
  });
  return response.data;
}
// Marks an order as paid (admin).
export async function confirmPayment(orderId, method, signal) {
  const response = await api.put(`/api/orders/${orderId}/confirm-payment`, null, {
    params: method ? { method } : {},
    signal,
  });
  return response.data;
}
