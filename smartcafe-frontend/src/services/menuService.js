import api from "./api";
export async function getCategories() {
  const response = await api.get("/api/category/getAllCategories", { timeout: 12000 });
  return response.data;
}
export async function getMenuItems() {
  const response = await api.get("/api/item/getAllCategories", { timeout: 12000 });
  return response.data;
}
