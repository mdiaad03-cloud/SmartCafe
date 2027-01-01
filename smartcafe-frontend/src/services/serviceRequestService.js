import api from "./api";

// Staff side of waiter and bill requests.
export async function getServiceRequests(signal) {
  const { data } = await api.get("/api/service-requests", { signal });
  return data;
}

export async function finishServiceRequest(id) {
  await api.put(`/api/service-requests/${id}/done`);
}
