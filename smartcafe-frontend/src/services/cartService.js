import api from "./api";
export async function getCart(sessionId) {
  const response = await api.get(`/api/cart/${sessionId}`);
  return response.data;
}
export async function addToCart(sessionId, menuItemId, quantity, note, addedBy) {
  const params = { quantity, addedBy };
  if (note) {
    params.note = note;
  }
  const response = await api.post(`/api/cart/add/${sessionId}/${menuItemId}`, null, { params });
  return response.data;
}
export async function removeFromCart(itemId) {
  await api.delete(`/api/cart/remove/${itemId}`);
}
