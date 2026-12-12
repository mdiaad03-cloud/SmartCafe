export const SERVICE_RATE = 0.12;
export function calculateServiceCharge(subtotal) {
  return Math.round(subtotal * SERVICE_RATE);
}
export function calculateCartTotals(items = []) {
  const subtotal = items.reduce((sum, item) => {
    const price = item.menuItem ? item.menuItem.price : item.unitPrice || 0;
    return sum + item.quantity * price;
  }, 0);
  const service = calculateServiceCharge(subtotal);
  const total = subtotal + service;
  return { subtotal, service, total };
}
