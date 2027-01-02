import api from "./api";

// The whole table cart becomes one order.
export async function createOrder(signal) {
  const response = await api.post("/api/orders", null, { signal });
  return response.data;
}

// Staff: today's orders and unfinished ones, or one past day (YYYY-MM-DD).
export async function getOrders(signal, date) {
  const response = await api.get("/api/orders", { signal, ...(date ? { params: { date } } : {}) });
  return response.data;
}

// Fetches one order with its items (guest: needs the table session token).
export async function getOrder(orderId, signal) {
  const response = await api.get(`/api/orders/${orderId}`, { signal });
  return response.data;
}

export async function updateOrderStatus(orderId, status, signal, reason) {
  const response = await api.put(`/api/orders/${orderId}/status`, null, {
    params: reason ? { status, reason } : { status },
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

// Marks an order as paid (staff).
export async function confirmPayment(orderId, method, signal) {
  const response = await api.put(`/api/orders/${orderId}/confirm-payment`, null, {
    params: method ? { method } : {},
    signal,
  });
  return response.data;
}
