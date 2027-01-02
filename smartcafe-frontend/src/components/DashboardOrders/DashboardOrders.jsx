import { useState } from "react";
import { formatTime, parseOrderDate } from "../../utils/time";
import { useI18n } from "../../i18n";
import { formatMoney, minutesSince } from "../Dashboard/format";
import { CancelDialog, PayDialog } from "../Dashboard/OrderDialogs";

export { formatTime, parseOrderDate };

export const LATE_MINUTES = 10;
const COLUMNS = ["PENDING", "PREPARING", "READY"];
const FILTERS = ["ACTIVE", ...COLUMNS, "DONE"];

const NEXT_ACTION = {
  PENDING: { next: "PREPARING", label: "own.orders.start" },
  PREPARING: { next: "READY", label: "own.orders.ready" },
  READY: { next: "DELIVERED", label: "own.orders.deliver" },
};

const HEAD_STYLE = { PENDING: "bg-sand", PREPARING: "bg-sky", READY: "bg-mint" };

const byAge = (a, b) => parseOrderDate(a.createdAt) - parseOrderDate(b.createdAt) || String(a.createdAt).localeCompare(String(b.createdAt));

const actionClass = "min-h-[48px] rounded-full text-sm font-bold px-4 cursor-pointer disabled:opacity-60";
const smallClass = "min-h-[44px] rounded-full border border-line bg-white text-xs font-semibold text-ink px-3 cursor-pointer disabled:opacity-60";

function OrderCard({ order, now, canManage, busy, onStatusChange, onPay, onCancel, onPrint }) {
  const { t, itemName, formatTime: time } = useI18n();
  const action = NEXT_ACTION[order.status];
  const number = order.number ?? order.id;
  const minutes = minutesSince(order.createdAt, now);
  const late = Boolean(action) && minutes >= LATE_MINUTES;
  const paid = order.paymentStatus === "PAID";
  const cancelled = order.status === "CANCELLED";
  const payable = canManage && !paid && !cancelled;
  const cancellable = payable && order.status !== "DELIVERED";
  const payment = paid ? "own.orders.paid" : order.paymentStatus === "REQUESTED" ? "own.orders.wants" : "own.orders.unpaid";

  return (
    <article
      aria-label={t("own.orders.number", { n: number })}
      className={`rounded-[20px] border-2 bg-white p-3.5 ${late ? "border-coral" : "border-line"} ${cancelled ? "opacity-70" : ""}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-2xl font-extrabold text-ink leading-tight">#{number}</p>
          <p className="text-base font-bold text-ink">{t("own.orders.table", { n: order.tableNumber ?? "?" })}</p>
        </div>
        <div className="text-end">
          <p className="text-xs text-muted">{time(order.createdAt)}</p>
          {action ? (
            <p className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${late ? "bg-coral text-white" : "bg-cream text-ink"}`}>
              {late && <span>{t("own.orders.late")} · </span>}
              {t("own.orders.waiting", { n: minutes })}
            </p>
          ) : (
            <p className="mt-1 inline-block rounded-full bg-line px-2.5 py-1 text-xs font-bold text-ink">{t(`own.status.${order.status}`)}</p>
          )}
        </div>
      </header>

      <ul className="mt-3 border-t border-dashed border-line">
        {(order.items || []).map((item) => (
          <li key={item.id} className="flex gap-3 border-b border-dashed border-line py-2.5">
            <span className="shrink-0 min-w-9 h-9 rounded-lg bg-ink text-white text-lg font-extrabold flex items-center justify-center px-1.5">
              {item.quantity}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold text-ink leading-snug break-words">
                <bdi>{itemName(item)}</bdi>
              </p>
              {item.options?.length > 0 && (
                <p className="text-sm text-ink">
                  {item.options.map((option, index) => (
                    <bdi key={index} className="inline-block me-1.5 rounded-md border border-line px-1.5">
                      {itemName(option)}
                    </bdi>
                  ))}
                </p>
              )}
              {item.note && (
                <p dir="auto" className="mt-1 rounded-lg bg-brand/30 px-2 py-1 text-base font-bold text-ink break-words">
                  {item.note}
                </p>
              )}
              {item.addedBy && <p className="text-xs text-muted">{t("own.orders.by", { name: item.addedBy })}</p>}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-sm text-ink">
          {t("own.orders.total")}: <strong>{formatMoney(order.total)} {t("own.egp")}</strong>
        </p>
        <p
          className={`rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink ${
            paid ? "bg-mint" : order.paymentStatus === "REQUESTED" ? "bg-peach" : "bg-white"
          }`}
        >
          {t(payment)}
          {order.paymentMethod && order.paymentStatus !== "UNPAID" ? ` · ${t(`own.method.${order.paymentMethod}`)}` : ""}
        </p>
      </div>

      {cancelled && (order.cancelReason || order.cancelledBy) && (
        <p className="mt-2 text-xs text-muted" dir="auto">
          {order.cancelReason}
          {order.cancelledBy ? ` · ${t("own.orders.cancelledBy", { name: order.cancelledBy })}` : ""}
        </p>
      )}

      <div className="mt-3 grid gap-2">
        {action && (
          <button type="button" disabled={busy} onClick={() => onStatusChange(order.id, action.next)} className={`${actionClass} bg-coral text-white`}>
            {t(action.label)}
          </button>
        )}
        {payable && (
          <button type="button" disabled={busy} onClick={() => onPay(order)} className={`${actionClass} bg-ink text-white`}>
            {t("own.orders.confirmPayment")}
          </button>
        )}
        <div className="flex flex-wrap gap-2">
          {onPrint && !cancelled && (
            <>
              <button type="button" onClick={() => onPrint(order, "ticket")} className={`${smallClass} flex-1`}>
                {t("own.orders.printTicket")}
              </button>
              <button type="button" onClick={() => onPrint(order, "receipt")} className={`${smallClass} flex-1`}>
                {t("own.orders.printReceipt")}
              </button>
            </>
          )}
          {cancellable && (
            <button type="button" disabled={busy} onClick={() => onCancel(order)} className={`${smallClass} flex-1 !text-coral`}>
              {t("own.orders.cancel")}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// Columns by status on wide screens, one filtered list on phones.
function DashboardOrders({ orders = [], onStatusChange, onConfirmPayment, onPrint, busyOrderId = null, canManage = true, now = Date.now() }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("ACTIVE");
  const [showDone, setShowDone] = useState(false);
  const [dialog, setDialog] = useState(null);

  const sorted = [...orders].sort(byAge);
  const done = sorted.filter((o) => !COLUMNS.includes(o.status)).reverse();

  const card = (order) => (
    <OrderCard
      key={order.id}
      order={order}
      now={now}
      canManage={canManage}
      busy={busyOrderId === order.id}
      onStatusChange={onStatusChange}
      onPay={(record) => setDialog({ type: "pay", record })}
      onCancel={(record) => setDialog({ type: "cancel", record })}
      onPrint={onPrint}
    />
  );

  // A dialog follows the live order, and closes by itself if it is gone.
  const current = dialog && orders.find((o) => o.id === dialog.record.id);

  return (
    <div>
      <div className="lg:hidden flex gap-2 mb-4 overflow-x-auto pb-1" role="group" aria-label={t("own.orders.filter")}>
        {FILTERS.map((value) => {
          const count = value === "ACTIVE" ? sorted.length - done.length : value === "DONE" ? done.length : sorted.filter((o) => o.status === value).length;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`shrink-0 min-h-[44px] px-4 rounded-full text-sm font-semibold cursor-pointer border ${
                filter === value ? "bg-ink text-white border-ink" : "bg-white text-ink border-line"
              }`}
            >
              {t(value === "ACTIVE" ? "own.orders.filterActive" : value === "DONE" ? "own.orders.filterDone" : `own.status.${value}`)} ({count})
            </button>
          );
        })}
      </div>

      {orders.length === 0 && <p className="lg:hidden text-sm text-muted">{t("own.orders.empty")}</p>}

      <div className={`grid gap-4 lg:grid-cols-3 lg:items-start ${filter === "DONE" ? "max-lg:hidden" : ""}`}>
        {COLUMNS.map((status) => {
          const list = sorted.filter((o) => o.status === status);
          return (
            <section
              key={status}
              aria-label={t(`own.status.${status}`)}
              className={filter !== "ACTIVE" && filter !== status ? "max-lg:hidden" : list.length ? "" : filter === "ACTIVE" ? "max-lg:hidden" : ""}
            >
              <h2 className={`mb-3 flex items-center justify-between rounded-2xl px-4 py-2.5 font-display font-extrabold text-ink ${HEAD_STYLE[status]}`}>
                <span>{t(`own.status.${status}`)}</span>
                <span className="text-xl">{list.length}</span>
              </h2>
              <div className="grid gap-3 md:max-lg:grid-cols-2">{list.map(card)}</div>
              {list.length === 0 && <p className="text-sm text-muted px-1">{t("own.orders.empty")}</p>}
            </section>
          );
        })}
      </div>

      {done.length > 0 && (
        <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className={`${smallClass} mt-5 max-lg:hidden`}>
          {showDone ? t("own.orders.hideDone") : t("own.orders.showDone", { n: done.length })}
        </button>
      )}
      <div className={`mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3 ${filter === "DONE" ? "" : "max-lg:hidden"} ${showDone ? "" : "lg:hidden"}`}>
        {(showDone || filter === "DONE") && done.map(card)}
      </div>

      {current && dialog.type === "pay" && (
        <PayDialog
          order={current}
          onClose={() => setDialog(null)}
          onConfirm={(method) => {
            setDialog(null);
            onConfirmPayment(current.id, method);
          }}
        />
      )}
      {current && dialog.type === "cancel" && (
        <CancelDialog
          order={current}
          onClose={() => setDialog(null)}
          onConfirm={(reason) => {
            setDialog(null);
            onStatusChange(current.id, "CANCELLED", reason);
          }}
        />
      )}
    </div>
  );
}

export default DashboardOrders;
