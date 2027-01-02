import api from "./api";

// Menu management (cafe owner). Reading the menu stays in menuService.
// What each item costs the cafe: {"<itemId>": cost}. Owner only.
export async function getItemCosts() {
  const { data } = await api.get("/api/item/costs");
  return data;
}

export async function addCategory(category) {
  const { data } = await api.post("/api/category/addCategory", category);
  return data;
}

export async function updateCategory(id, category) {
  const { data } = await api.put(`/api/category/updateCategory/${id}`, category);
  return data;
}

export async function deleteCategory(id) {
  await api.delete(`/api/category/deleteCategory/${id}`);
}

export async function addItem(item) {
  const { data } = await api.post("/api/item/addnewItem", item);
  return data;
}

export async function updateItem(id, item) {
  const { data } = await api.put(`/api/item/updateItem/${id}`, item);
  return data;
}

export async function updateAvailability(id, available) {
  const { data } = await api.put(`/api/item/updateAvailability/${id}`, null, { params: { available } });
  return data;
}

export async function deleteItem(id) {
  await api.delete(`/api/item/deleteItem/${id}`);
}

// Uploads a prepared photo and returns {url}.
export async function uploadImage(blob) {
  const form = new FormData();
  form.append("file", blob, blob.type === "image/webp" ? "photo.webp" : "photo.jpg");
  const { data } = await api.post("/api/item/uploadImage", form);
  return data;
}
