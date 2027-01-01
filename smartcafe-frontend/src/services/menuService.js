import api from "./api";
export async function getCategories() {
  const response = await api.get("/api/category/getAllCategories", { timeout: 12000 });
  return response.data;
}
export async function getMenuItems() {
  const response = await api.get("/api/item/getAllCategories", { timeout: 12000 });
  return response.data;
}
// Menu management (admin).
export async function addCategory(category) {
  const response = await api.post("/api/category/addCategory", category);
  return response.data;
}
export async function updateCategory(id, category) {
  const response = await api.put(`/api/category/updateCategory/${id}`, category);
  return response.data;
}
export async function deleteCategory(id) {
  await api.delete(`/api/category/deleteCategory/${id}`);
}
export async function addItem(item) {
  const response = await api.post("/api/item/addnewItem", item);
  return response.data;
}
export async function updateItem(id, item) {
  const response = await api.put(`/api/item/updateItem/${id}`, item);
  return response.data;
}
export async function updateAvailability(id, available) {
  const response = await api.put(`/api/item/updateAvailability/${id}`, null, { params: { available } });
  return response.data;
}
export async function deleteItem(id) {
  await api.delete(`/api/item/deleteItem/${id}`);
}
// Uploads a prepared photo and returns {url}.
export async function uploadImage(blob) {
  const form = new FormData();
  form.append("file", blob, blob.type === "image/webp" ? "photo.webp" : "photo.jpg");
  const response = await api.post("/api/item/uploadImage", form);
  return response.data;
}
