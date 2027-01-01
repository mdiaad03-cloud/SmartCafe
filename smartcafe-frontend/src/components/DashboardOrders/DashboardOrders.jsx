import { useState } from "react";
import { getOrderItems } from "../../services/orderService";
import { formatTime, parseOrderDate } from "../../utils/time";
import { useI18n } from "../../i18n";

export { formatTime, parseOrderDate };

const FILTERS = ["ALL", "PENDING", "PREPARING", "READY", "CANCELLED"];

const STATUS_STYLE = {
  PENDING: "bg-sand",
  PREPARING: "bg-sky",
  READY: "bg-mint",
  CANCELLED: "bg-line",
};

const DONE_STATUSES = ["READY", "DELIVERED", "CANCELLED"];

function paymentLabel({ paymentStatus, paymentMethod }, t, label) {
  const key = { REQUESTED: "orders.wants", PAID: "orders.paid" }[paymentStatus];
  if (!key) {
    return t("orders.unpaid");
  }
  return paymentMethod ? `${t(key)} · ${label("methodShort", paymentMethod)}` : t(key);
}

const NEXT_ACTION = {
  PENDING: { next: "PREPARING", label: "orders.start" },
  PREPARING: { next: "READY", label: "orders.ready" },
};

// Active orders first (oldest first, so nothing waits too long), finished ones last.
function sortOrders(orders) {
  return [...orders].sort((a, b) => {
    const aDone = DONE_STATUSES.includes(a.status) ? 1 : 0;
    const bDone = DONE_STATUSES.includes(b.status) ? 1 : 0;

    if (aDone !== bDone) {
      return aDone - bDone;
    }

    const diff = parseOrderDate(a.createdAt).getTime() - parseOrderDate(b.createdAt).getTime();
    if (!Number.isNaN(diff)) {
      return diff;
    }

    return String(a.createdAt).localeCompare(String(b.createdAt));
  });
}

function OrderCard({ order, onStatusChange, onConfirmPayment, busy }) {
  const { t, label, itemName, formatTime: formatOrderTime } = useI18n();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [itemsError, setItemsError] = useState(false);

  const action = NEXT_ACTION[order.status];
  const tableNumber = order.tableSession && order.tableSession.cafeTable ? order.tableSession.cafeTable.number : "?";
  const canConfirm = order.paymentStatus !== "PAID" && order.status !== "CANCELLED";
  const canCancel = canConfirm && order.status !== "DELIVERED";

  function handleCancel() {
    if (window.confirm(t("orders.cancelConfirm", { n: order.id }))) {
      onStatusChange(order.id, "CANCELLED");
    }
  }

  async function toggleItems() {
    const willOpen = !open;
    setOpen(willOpen);

    if (willOpen && items === null) {
      try {
        setItems(await getOrderItems(order.id));
        setItemsError(false);
      } catch {
        setItemsError(true);
      }
    }
  }

  return (
    <li className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-extrabold text-ink">
            #{order.id} <span className="text-muted font-semibold text-sm">· {t("order.table", { n: tableNumber })}</span>
          </p>
          <p className="text-xs text-muted">
            {formatOrderTime(order.createdAt)} · {order.total} {t("common.egp")}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink ${STATUS_STYLE[order.status] || "bg-sand"}`}>
            {label("status", order.status)}
          </span>
          <span
            className={`rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink ${
              order.paymentStatus === "PAID" ? "bg-mint" : order.paymentStatus === "REQUESTED" ? "bg-peach" : "bg-white"
            }`}
          >
            {paymentLabel(order, t, label)}
          </span>
        </div>
      </div>

      {open && (
        <div className="mt-3 pt-3 border-t border-dashed border-line text-sm">
          {itemsError && <p className="text-xs text-coral">{t("orders.itemsError")}</p>}
          {!itemsError && items === null && <p className="text-xs text-muted">{t("orders.itemsLoading")}</p>}
          {items && (
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 text-ink">
                  <span className="min-w-0">
                    <span className="block">{itemName(item.menuItem)}</span>
                    {item.note && <span dir="auto" className="block text-xs text-muted break-words">{item.note}</span>}
                  </span>
                  <span className="text-muted">{t("common.qty", { n: item.quantity })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleItems}
          aria-expanded={open}
          className="min-h-[44px] px-3 rounded-full border border-line text-xs font-semibold text-ink cursor-pointer"
        >
          {open ? t("orders.hide") : t("orders.show")}
        </button>

        {action && (
          <button
            type="button"
            onClick={() => onStatusChange(order.id, action.next)}
            disabled={busy}
            className="min-h-[44px] px-4 rounded-full bg-coral text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {t(action.label)}
          </button>
        )}

        {canConfirm && (
          <button
            type="button"
            onClick={() => onConfirmPayment(order.id)}
            disabled={busy}
            className="min-h-[44px] px-4 rounded-full bg-ink text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {t("orders.confirmPayment")}
          </button>
        )}

        {canCancel && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={busy}
            className="min-h-[44px] px-3 rounded-full border border-line text-xs font-semibold text-coral cursor-pointer disabled:opacity-60"
          >
            {t("orders.cancel")}
          </button>
        )}
      </div>
    </li>
  );
}

function DashboardOrders({ orders = [], onStatusChange, onConfirmPayment, busyOrderId = null }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("ALL");

  const visible = sortOrders(orders).filter((o) => filter === "ALL" || o.status === filter);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label={t("orders.filter")}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`min-h-[44px] px-4 rounded-full text-xs font-semibold cursor-pointer border ${
              filter === f ? "bg-ink text-white border-ink" : "bg-white text-ink border-line"
            }`}
          >
            {t(`filter.${f}`)}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted">{t("orders.empty")}</p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onStatusChange={onStatusChange}
              onConfirmPayment={onConfirmPayment}
              busy={busyOrderId === order.id}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export default DashboardOrders;
