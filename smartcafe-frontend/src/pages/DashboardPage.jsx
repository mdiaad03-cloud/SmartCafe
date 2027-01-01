import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardOrders from "../components/DashboardOrders/DashboardOrders";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import BookingList from "../components/BookingList/BookingList";
import { confirmPayment, getOrders, updateOrderStatus } from "../services/orderService";
import { endSession, getTables } from "../services/tableService";
import { cancelBooking, getBookings } from "../services/bookingService";
import { logout } from "../services/authService";
import { useI18n } from "../i18n";

const POLL_MS = 5000;

function DashboardPage() {
  const navigate = useNavigate();
  const { t, errorText } = useI18n();
  const [tab, setTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [bookings, setBookings] = useState([]);
  // Errors are kept as {key, raw} so switching language retranslates them.
  const [ordersError, setOrdersError] = useState(null);
  const [tablesError, setTablesError] = useState(null);
  const [bookingsError, setBookingsError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [busyTableId, setBusyTableId] = useState(null);

  const loadOrders = useCallback(async (signal) => {
    try {
      setOrders(await getOrders(signal));
      setOrdersError(null);
    } catch {
      if (!(signal && signal.aborted)) {
        setOrdersError({ key: "error.refreshOrders" });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTables = useCallback(async (signal) => {
    try {
      setTables(await getTables(signal));
      setTablesError(null);
    } catch {
      if (!(signal && signal.aborted)) {
        setTablesError({ key: "error.loadTables" });
      }
    }
  }, []);

  const loadBookings = useCallback(async (signal) => {
    try {
      setBookings(await getBookings(signal));
      setBookingsError(null);
    } catch {
      if (!(signal && signal.aborted)) {
        setBookingsError({ key: "error.loadBookings" });
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    loadOrders(controller.signal);
    loadTables(controller.signal);
    loadBookings(controller.signal);

    const interval = setInterval(() => {
      loadOrders(controller.signal);
      loadTables(controller.signal);
      loadBookings(controller.signal);
    }, POLL_MS);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [loadOrders, loadTables, loadBookings]);

  async function runOrderAction(orderId, request, key) {
    setBusyOrderId(orderId);

    try {
      const updated = await request();
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      setOrdersError(null);
    } catch (err) {
      setOrdersError({ key, raw: err?.response?.data?.error });
    } finally {
      setBusyOrderId(null);
    }
  }

  function handleStatusChange(orderId, status) {
    return runOrderAction(orderId, () => updateOrderStatus(orderId, status), "error.updateOrder");
  }

  function handleConfirmPayment(orderId) {
    return runOrderAction(orderId, () => confirmPayment(orderId), "error.confirmPayment");
  }

  async function handleEndSession(tableId) {
    setBusyTableId(tableId);

    try {
      await endSession(tableId);
      await loadTables();
      setTablesError(null);
    } catch {
      setTablesError({ key: "error.endSession" });
    } finally {
      setBusyTableId(null);
    }
  }

  async function handleCancelBooking(bookingId) {
    try {
      const updated = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) => (String(b.id) === String(bookingId) ? { ...b, ...(updated || {}), status: "CANCELLED" } : b))
      );
      setBookingsError(null);
    } catch {
      setBookingsError({ key: "error.cancelThatBooking" });
    }
  }

  function handleLogout() {
    logout();
    navigate("/admin/login", { replace: true });
  }

  const count = (status) => orders.filter((o) => o.status === status).length;

  const tabClass = (name) =>
    `min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer ${tab === name ? "bg-ink text-white" : "bg-white text-ink border border-line"}`;

  return (
    <div className="container py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("dash.title")}</h1>
          <p className="text-xs text-muted">{t("dash.refresh", { n: POLL_MS / 1000 })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/dashboard/menu" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
            {t("dash.menuLink")}
          </Link>
          <Link to="/dashboard/qr" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
            {t("dash.qrLink")}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center min-h-[44px] rounded-full border border-line bg-white text-ink text-xs font-semibold px-4 cursor-pointer transition hover:border-ink"
          >
            {t("dash.logout")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl bg-sand p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("PENDING")}</p>
          <p className="text-xs text-muted">{t("filter.PENDING")}</p>
        </div>
        <div className="rounded-2xl bg-sky p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("PREPARING")}</p>
          <p className="text-xs text-muted">{t("filter.PREPARING")}</p>
        </div>
        <div className="rounded-2xl bg-mint p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("READY")}</p>
          <p className="text-xs text-muted">{t("filter.READY")}</p>
        </div>
      </div>

      <div className="flex gap-2 mb-5" role="tablist" aria-label={t("dash.sections")}>
        <button type="button" role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")} className={tabClass("orders")}>
          {t("dash.orders")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "tables"} onClick={() => setTab("tables")} className={tabClass("tables")}>
          {t("dash.tables")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "bookings"} onClick={() => setTab("bookings")} className={tabClass("bookings")}>
          {t("dash.bookings")}
        </button>
      </div>

      {tab === "orders" && (
        <>
          {ordersError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {errorText(ordersError.raw, ordersError.key)}
            </p>
          )}
          {loading ? (
            <p className="text-sm text-muted">{t("dash.loadingOrders")}</p>
          ) : (
            <DashboardOrders
              orders={orders}
              onStatusChange={handleStatusChange}
              onConfirmPayment={handleConfirmPayment}
              busyOrderId={busyOrderId}
            />
          )}
        </>
      )}

      {tab === "tables" && (
        <>
          {tablesError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {errorText(tablesError.raw, tablesError.key)}
            </p>
          )}
          <DashboardTables tables={tables} orders={orders} onEndSession={handleEndSession} busyTableId={busyTableId} />
        </>
      )}

      {tab === "bookings" && (
        <>
          {bookingsError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {errorText(bookingsError.raw, bookingsError.key)}
            </p>
          )}
          <BookingList bookings={bookings} onCancel={handleCancelBooking} />
        </>
      )}
    </div>
  );
}

export default DashboardPage;
