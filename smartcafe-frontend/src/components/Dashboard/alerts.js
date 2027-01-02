// What is new since the last poll. `memory` is {orders: Set|null, acked: Set};
// orders is null before the first poll, so a page load does not chime for old orders.
export const emptyMemory = () => ({ orders: null, acked: new Set() });

export function diffOrders(orders, memory) {
  const pending = orders.filter((o) => o.status === "PENDING").map((o) => o.id);
  const seen = memory.orders;
  const fresh = seen ? pending.filter((id) => !seen.has(id)) : [];
  const next = new Set(seen || []);
  orders.forEach((o) => next.add(o.id));
  return { fresh, memory: { ...memory, orders: next } };
}

// Requests that should still be ringing.
export const unacked = (requests, memory) => requests.filter((r) => !memory.acked.has(r.id));

export const acknowledge = (requests, memory) => ({
  ...memory,
  acked: new Set([...memory.acked, ...requests.map((r) => r.id)]),
});

export const waitingCount = (orders, requests) => orders.filter((o) => o.status === "PENDING").length + requests.length;
