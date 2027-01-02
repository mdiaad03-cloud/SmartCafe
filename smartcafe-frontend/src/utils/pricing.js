export const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

// The same HALF_UP 2-decimal rounding as the backend, done in whole piastres
// so that floating point can not move a half down.
export function calculateServiceCharge(subtotal, serviceRate = 0) {
  const piastres = Math.round(subtotal * 100);
  const rate = Math.round(serviceRate * 1e6);
  return Math.floor((piastres * rate + 5e5) / 1e6) / 100;
}

export const linePrice = (item) => item.unitPrice ?? item.menuItem?.price ?? 0;

// An estimate for the cart; orders and bills show the server's own numbers.
export function calculateCartTotals(items = [], serviceRate = 0) {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.quantity * linePrice(item), 0));
  const service = calculateServiceCharge(subtotal, serviceRate);
  return { subtotal, service, total: roundMoney(subtotal + service) };
}
