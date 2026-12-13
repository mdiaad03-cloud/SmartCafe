import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardOrders from "../components/DashboardOrders/DashboardOrders";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import BookingList from "../components/BookingList/BookingList";
import { getOrders, updateOrderStatus } from "../services/orderService";
import { endSession, getTables } from "../services/tableService";
import { cancelBooking, getBookings } from "../services/bookingService";
import { logout } from "../services/authService";

const POLL_MS = 5000;

function DashboardPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [ordersError, setOrdersError] = useState("");
  const [tablesError, setTablesError] = useState("");
  const [bookingsError, setBookingsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [busyTableId, setBusyTableId] = useState(null);

  const loadOrders = useCallback(async (signal) => {
    try {
      setOrders(await getOrders(signal));
      setOrdersError("");
    } catch {
      if (!(signal && signal.aborted)) {
        setOrdersError("Could not refresh orders. Retrying...");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTables = useCallback(async (signal) => {
    try {
      setTables(await getTables(signal));
      setTablesError("");
    } catch {
      if (!(signal && signal.aborted)) {
        setTablesError("Could not load tables.");
      }
    }
  }, []);

  const loadBookings = useCallback(async (signal) => {
    try {
      setBookings(await getBookings(signal));
      setBookingsError("");
    } catch {
      if (!(signal && signal.aborted)) {
        setBookingsError("Could not load bookings.");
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

  async function handleStatusChange(orderId, status) {
    setBusyOrderId(orderId);

    try {
      const updated = await updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      setOrdersError("");
    } catch {
      setOrdersError("Could not update that order.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleEndSession(tableId) {
    setBusyTableId(tableId);

    try {
      await endSession(tableId);
      await loadTables();
      setTablesError("");
    } catch {
      setTablesError("Could not end that session.");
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
      setBookingsError("");
    } catch {
      setBookingsError("Could not cancel that booking.");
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
          <h1 className="font-display text-2xl font-extrabold text-ink">Barista dashboard</h1>
          <p className="text-xs text-muted">Refreshes every {POLL_MS / 1000} seconds</p>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/dashboard/qr" className="inline-flex items-center min-h-[44px] text-sm font-semibold text-coral underline">
            Table QR codes →
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center min-h-[44px] rounded-full border border-line bg-white text-ink text-xs font-semibold px-4 cursor-pointer transition hover:border-ink"
          >
            Log out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl bg-sand p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("PENDING")}</p>
          <p className="text-xs text-muted">Pending</p>
        </div>
        <div className="rounded-2xl bg-sky p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("PREPARING")}</p>
          <p className="text-xs text-muted">Preparing</p>
        </div>
        <div className="rounded-2xl bg-mint p-4 text-center">
          <p className="font-display text-2xl font-extrabold text-ink">{count("READY")}</p>
          <p className="text-xs text-muted">Ready</p>
        </div>
      </div>

      <div className="flex gap-2 mb-5" role="tablist" aria-label="Dashboard sections">
        <button type="button" role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")} className={tabClass("orders")}>
          Orders
        </button>
        <button type="button" role="tab" aria-selected={tab === "tables"} onClick={() => setTab("tables")} className={tabClass("tables")}>
          Tables
        </button>
        <button type="button" role="tab" aria-selected={tab === "bookings"} onClick={() => setTab("bookings")} className={tabClass("bookings")}>
          Bookings
        </button>
      </div>

      {tab === "orders" && (
        <>
          {ordersError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {ordersError}
            </p>
          )}
          {loading ? (
            <p className="text-sm text-muted">Loading orders...</p>
          ) : (
            <DashboardOrders orders={orders} onStatusChange={handleStatusChange} busyOrderId={busyOrderId} />
          )}
        </>
      )}

      {tab === "tables" && (
        <>
          {tablesError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {tablesError}
            </p>
          )}
          <DashboardTables tables={tables} orders={orders} onEndSession={handleEndSession} busyTableId={busyTableId} />
        </>
      )}

      {tab === "bookings" && (
        <>
          {bookingsError && (
            <p role="alert" className="mb-3 text-xs text-coral">
              {bookingsError}
            </p>
          )}
          <BookingList bookings={bookings} onCancel={handleCancelBooking} />
        </>
      )}
    </div>
  );
}

export default DashboardPage;
