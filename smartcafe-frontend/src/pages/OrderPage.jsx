import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import OrderTracker from "../components/OrderTracker/OrderTracker";
import PaymentMock from "../components/PaymentMock/PaymentMock";
import { getOrder, getOrderItems } from "../services/orderService";
import { resolveDrinkImage } from "../data/drinkImages";
import { useI18n } from "../i18n";

const POLL_MS = 4000;

const roundMoney = (value) => Math.round(value * 100) / 100;

// Nothing more can change once the order is cancelled, or served and paid.
function isFinished(order) {
  if (order.status === "CANCELLED") {
    return true;
  }
  return (order.status === "READY" || order.status === "DELIVERED") && order.paymentStatus === "PAID";
}

function OrderPage() {
  const { orderId } = useParams();
  const { t, itemName } = useI18n();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");
  // Counts payment requests so a poll started before one can't undo it.
  const paymentVersion = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    async function load() {
      const version = paymentVersion.current;

      try {
        const found = await getOrder(orderId);

        if (cancelled) {
          return;
        }

        const orderItems = await getOrderItems(found.id);

        if (cancelled) {
          return;
        }

        const stale = version !== paymentVersion.current;
        if (!stale) {
          setOrder(found);
        }
        setItems(orderItems);
        setStatus("ready");

        if (stale || !isFinished(found)) {
          timer = setTimeout(load, POLL_MS);
        }
      } catch (err) {
        if (cancelled) {
          return;
        }

        const code = err && err.response ? err.response.status : null;
        if (code === 404 || code === 403) {
          setStatus(code === 404 ? "not-found" : "forbidden");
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
    return <div className="container py-16 text-sm text-muted">{t("order.loading")}</div>;
  }

  if (status === "not-found") {
    return (
      <div className="container py-16 text-center">
        <p className="text-sm text-coral mb-4">{t("order.notFound", { n: orderId })}</p>
        <Link to="/" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
          {t("order.back")}
        </Link>
      </div>
    );
  }

  if (status === "forbidden") {
    return (
      <div className="container py-16 text-center">
        <p className="text-sm text-coral mb-4">{t("order.forbidden")}</p>
        <Link to="/" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
          {t("order.back")}
        </Link>
      </div>
    );
  }

  if (status === "error") {
    return <div className="container py-16 text-sm text-coral">{t("order.loadError")}</div>;
  }

  // order.total already includes the service charge.
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0));
  const total = order.total;
  const service = roundMoney(total - subtotal);
  const cancelled = order.status === "CANCELLED";

  function handlePaymentRequested(updated) {
    paymentVersion.current += 1;
    setOrder((prev) => ({ ...prev, ...updated }));
  }
  const tableNumber = order.tableSession && order.tableSession.cafeTable ? order.tableSession.cafeTable.number : null;

  return (
    <div className="container py-10 flex justify-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white border border-line p-6 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("order.title", { n: order.id })}</h1>
          {tableNumber ? <p className="text-xs text-muted mt-1">{t("order.table", { n: tableNumber })}</p> : null}
        </div>

        {cancelled ? (
          <p role="status" className="rounded-2xl bg-peach p-4 text-center text-sm font-semibold text-ink">
            {t("order.cancelled")}
          </p>
        ) : (
          <OrderTracker status={order.status} />
        )}

        <div>
          <h2 className="font-display text-base font-bold text-ink mb-2">{t("order.items")}</h2>
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2.5 min-w-0">
                  <img src={resolveDrinkImage(item.menuItem)} alt="" className="w-9 h-9 rounded-lg object-cover bg-cream shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-ink">
                      {itemName(item.menuItem)} <span className="text-muted">{t("common.qty", { n: item.quantity })}</span>
                    </span>
                    {item.note && <span dir="auto" className="block text-[11px] text-muted break-words">{item.note}</span>}
                  </span>
                </span>
                <span className="font-semibold text-ink shrink-0">{item.quantity * item.unitPrice} {t("common.egp")}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 pt-3 border-t border-line space-y-1">
            <div className="flex justify-between text-xs text-muted">
              <span>{t("cart.subtotal")}</span>
              <span>{subtotal} {t("common.egp")}</span>
            </div>
            <div className="flex justify-between text-xs text-muted">
              <span>{t("cart.service")}</span>
              <span>{service} {t("common.egp")}</span>
            </div>
            <div className="flex justify-between font-display text-base font-extrabold text-ink">
              <span>{t("cart.total")}</span>
              <span>{total} {t("common.egp")}</span>
            </div>
          </div>
        </div>

        {!cancelled && (
          <PaymentMock
            orderId={order.id}
            amount={total}
            paymentStatus={order.paymentStatus}
            paymentMethod={order.paymentMethod}
            onRequested={handlePaymentRequested}
          />
        )}

        <Link
          to="/"
          className="flex items-center justify-center min-h-[44px] rounded-full bg-ink text-white text-sm font-medium px-4 hover:opacity-90 transition"
        >
          {t("order.back")}
        </Link>
      </div>
    </div>
  );
}

export default OrderPage;
