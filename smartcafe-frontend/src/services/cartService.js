import api from "./api";

// The backend finds the cart from the X-Session-Token header.
export async function getCart() {
  const response = await api.get("/api/cart");
  return response.data;
}

export async function addToCart({ menuItemId, quantity = 1, note = "", addedBy, choiceIds = [] }) {
  const response = await api.post("/api/cart/items", { menuItemId, quantity, note, addedBy, choiceIds });
  return response.data;
}

export async function updateCartItem(itemId, quantity) {
  const response = await api.put(`/api/cart/items/${itemId}`, null, { params: { quantity } });
  return response.data;
}

export async function removeFromCart(itemId) {
  await api.delete(`/api/cart/items/${itemId}`);
}
