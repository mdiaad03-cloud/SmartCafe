import PaymobSandbox from "../components/PaymobSandbox";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import OrderTracker from "../components/OrderTracker/OrderTracker";
import PaymentMock from "../components/PaymentMock/PaymentMock";
import OrderLines from "../components/OrderLines/OrderLines";
import Totals from "../components/OrderLines/Totals";
import TableActions from "../components/TableActions/TableActions";
import { getOrder } from "../services/orderService";
import { useCafe } from "../context/cafe";
import { readStoredSession } from "../utils/guestSession";
import { useI18n } from "../i18n";

const POLL_MS = 4000;

// Nothing more can change once the order is cancelled, or served and paid.
function isFinished(order) {
  if (order.status === "CANCELLED") {
    return true;
  }
  return (order.status === "READY" || order.status === "DELIVERED") && order.paymentStatus === "PAID";
}

const linkClass = "flex items-center justify-center min-h-[44px] rounded-full text-sm font-medium px-4 transition";

function OrderPage() {
  const { orderId } = useParams();
  const { t } = useI18n();
  const { cafe } = useCafe();
  const [order, setOrder] = useState(null);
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

        const stale = version !== paymentVersion.current;
        if (!stale) {
          setOrder(found);
        }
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

  if (status === "not-found" || status === "forbidden") {
    return (
      <div className="container py-16 text-center">
        <p className="text-sm text-coral mb-4">{status === "forbidden" ? t("order.forbidden") : t("order.notFound", { n: orderId })}</p>
        <Link to="/menu" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
          {t("order.back")}
        </Link>
      </div>
    );
  }

  if (status === "error") {
    return <div className="container py-16 text-sm text-coral">{t("order.loadError")}</div>;
  }

  const cancelled = order.status === "CANCELLED";

  function handlePaymentRequested(updated) {
    paymentVersion.current += 1;
    setOrder((prev) => ({ ...prev, ...updated }));
  }

  return (
    <div className="container max-sm:!px-4 py-8 flex justify-center">
      <div className="w-full max-w-lg rounded-[28px] bg-white border border-line p-5 sm:p-6 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("order.title", { n: order.number })}</h1>
          {order.tableNumber ? <p className="text-xs text-muted mt-1">{t("order.table", { n: order.tableNumber })}</p> : null}
        </div>

        {cancelled ? (
          <div role="status" className="rounded-2xl bg-peach p-4 text-center text-sm font-semibold text-ink">
            <p>{t("order.cancelled")}</p>
            {order.cancelReason && (
              <p dir="auto" className="text-xs font-normal mt-1">{t("order.cancelReason", { reason: order.cancelReason })}</p>
            )}
          </div>
        ) : (
          <OrderTracker status={order.status} />
        )}

        <div>
          <h2 className="font-display text-base font-bold text-ink mb-2">{t("order.items")}</h2>
          <OrderLines items={order.items} />
          <Totals subtotal={order.subtotal} service={order.serviceAmount} total={order.total} />
        </div>

        {!cancelled && (
          <PaymentMock
            orderId={order.id}
            amount={order.total}
            paymentStatus={order.paymentStatus}
            paymentMethod={order.paymentMethod}
            instapayHandle={cafe?.instapayHandle}
            onRequested={handlePaymentRequested}
          />
        )}

        {import.meta.env.VITE_PAYMOB_SANDBOX === "true" && !cancelled && order.paymentStatus === "UNPAID" && <PaymobSandbox order={order} />}
        <TableActions sessionToken={readStoredSession()?.sessionToken} />

        <div className="space-y-2">
          <Link to="/bill" className={`${linkClass} border border-line text-ink`}>
            {t("cart.toBill")}
          </Link>
          <Link to="/menu" className={`${linkClass} bg-ink text-white hover:opacity-90`}>
            {t("order.back")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default OrderPage;
