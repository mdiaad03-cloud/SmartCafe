import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import OrderTracker from "../components/OrderTracker/OrderTracker";
import PaymentMock from "../components/PaymentMock/PaymentMock";
import { getOrderItems, getOrders } from "../services/orderService";
import { calculateServiceCharge } from "../utils/pricing";
import { resolveDrinkImage } from "../data/drinkImages";

const POLL_MS = 4000;

function OrderPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    async function load() {
      try {
        const orders = await getOrders();
        const found = orders.find((o) => String(o.id) === String(orderId));

        if (cancelled) {
          return;
        }

        if (!found) {
          setStatus("not-found");
          return;
        }

        const orderItems = await getOrderItems(found.id);

        if (cancelled) {
          return;
        }

        setOrder(found);
        setItems(orderItems);
        setStatus("ready");

        // Keep checking until the drinks are ready.
        if (found.status !== "READY") {
          timer = setTimeout(load, POLL_MS);
        }
      } catch {
        if (cancelled) {
          return;
        }

        // A failed refresh shouldn't wipe an order we already showed.
        setStatus((prev) => (prev === "ready" ? prev : "error"));
        timer = setTimeout(load, POLL_MS);
      }
    }

    load();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [orderId]);

  if (status === "loading") {
    return <div className="container py-16 text-sm text-muted">Loading your order...</div>;
  }

  if (status === "not-found") {
    return (
      <div className="container py-16 text-center">
        <p className="text-sm text-coral mb-4">We couldn't find order #{orderId}.</p>
        <Link to="/" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
          Back to menu
        </Link>
      </div>
    );
  }

  if (status === "error") {
    return <div className="container py-16 text-sm text-coral">Could not load your order. Retrying...</div>;
  }

  const subtotal = order.total;
  const service = calculateServiceCharge(subtotal);
  const total = subtotal + service;
  const tableNumber = order.tableSession && order.tableSession.cafeTable ? order.tableSession.cafeTable.number : null;

  return (
    <div className="container py-10 flex justify-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white border border-line p-6 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">Order #{order.id}</h1>
          {tableNumber ? <p className="text-xs text-muted mt-1">Table {tableNumber}</p> : null}
        </div>

        <OrderTracker status={order.status} />

        <div>
          <h2 className="font-display text-base font-bold text-ink mb-2">Your items</h2>
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2.5 min-w-0">
                  <img src={resolveDrinkImage(item.menuItem)} alt="" className="w-9 h-9 rounded-lg object-cover bg-cream shrink-0" />
                  <span className="truncate text-ink">
                    {item.menuItem.name} <span className="text-muted">x{item.quantity}</span>
                  </span>
                </span>
                <span className="font-semibold text-ink shrink-0">{item.quantity * item.unitPrice} EGP</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 pt-3 border-t border-line space-y-1">
            <div className="flex justify-between text-xs text-muted">
              <span>Service 12%</span>
              <span>{service} EGP</span>
            </div>
            <div className="flex justify-between font-display text-base font-extrabold text-ink">
              <span>Total</span>
              <span>{total} EGP</span>
            </div>
          </div>
        </div>

        <PaymentMock orderId={order.id} amount={total} />

        <Link
          to="/"
          className="flex items-center justify-center min-h-[44px] rounded-full bg-ink text-white text-sm font-medium px-4 hover:opacity-90 transition"
        >
          Back to menu
        </Link>
      </div>
    </div>
  );
}

export default OrderPage;
