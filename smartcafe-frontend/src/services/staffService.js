import api from "./api";

export async function getStaff(signal) {
  const { data } = await api.get("/api/staff", { signal });
  return data;
}

export async function createStaff({ name, email, password, role }) {
  const { data } = await api.post("/api/staff", { name, email, password, role });
  return data;
}

// `password` is only sent when it is being reset.
export async function updateStaff(id, { name, role, active, password }) {
  const { data } = await api.put(`/api/staff/${id}`, { name, role, active, ...(password ? { password } : {}) });
  return data;
}
