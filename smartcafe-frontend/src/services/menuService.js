import api from "./api";
export async function getCategories() {
  const response = await api.get("/api/category/getAllCategories");
  return response.data;
}
export async function getMenuItems() {
  const response = await api.get("/api/item/getAllCategories");
  return response.data;
}
