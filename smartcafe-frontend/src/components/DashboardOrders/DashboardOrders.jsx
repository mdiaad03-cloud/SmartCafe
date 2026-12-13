import { useState } from "react";
import { getOrderItems } from "../../services/orderService";

const FILTERS = ["ALL", "PENDING", "PREPARING", "READY"];

const STATUS_STYLE = {
  PENDING: "bg-sand",
  PREPARING: "bg-sky",
  READY: "bg-mint",
};

const NEXT_ACTION = {
  PENDING: { next: "PREPARING", label: "Start preparing" },
  PREPARING: { next: "READY", label: "Mark ready" },
};

// Active orders first (oldest first, so nothing waits too long), ready ones last.
function sortOrders(orders) {
  return [...orders].sort((a, b) => {
    const aDone = a.status === "READY" ? 1 : 0;
    const bDone = b.status === "READY" ? 1 : 0;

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

export function parseOrderDate(value) {
  if (!value) {
    return new Date(NaN);
  }

  const trimmed = String(value).trim().replace(/(\.\d{3})\d+/, "$1");
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed) ? trimmed : `${trimmed}Z`;
  return new Date(normalized);
}

export function formatTime(value) {
  const date = parseOrderDate(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function OrderCard({ order, onStatusChange, busy }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [itemsError, setItemsError] = useState(false);

  const action = NEXT_ACTION[order.status];
  const tableNumber = order.tableSession && order.tableSession.cafeTable ? order.tableSession.cafeTable.number : "?";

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
            #{order.id} <span className="text-muted font-semibold text-sm">· Table {tableNumber}</span>
          </p>
          <p className="text-xs text-muted">
            {formatTime(order.createdAt)} · {order.total} EGP
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink ${STATUS_STYLE[order.status] || "bg-sand"}`}>
          {order.status}
        </span>
      </div>

      {open && (
        <div className="mt-3 pt-3 border-t border-dashed border-line text-sm">
          {itemsError && <p className="text-xs text-coral">Could not load items.</p>}
          {!itemsError && items === null && <p className="text-xs text-muted">Loading items...</p>}
          {items && (
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between text-ink">
                  <span>{item.menuItem.name}</span>
                  <span className="text-muted">x{item.quantity}</span>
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
          {open ? "Hide items" : "Show items"}
        </button>

        {action && (
          <button
            type="button"
            onClick={() => onStatusChange(order.id, action.next)}
            disabled={busy}
            className="min-h-[44px] px-4 rounded-full bg-coral text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {action.label}
          </button>
        )}
      </div>
    </li>
  );
}

function DashboardOrders({ orders = [], onStatusChange, busyOrderId = null }) {
  const [filter, setFilter] = useState("ALL");

  const visible = sortOrders(orders).filter((o) => filter === "ALL" || o.status === filter);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Filter orders">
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
            {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted">No orders here.</p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((order) => (
            <OrderCard key={order.id} order={order} onStatusChange={onStatusChange} busy={busyOrderId === order.id} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default DashboardOrders;
