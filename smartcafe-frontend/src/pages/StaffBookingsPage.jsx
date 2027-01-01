import { useCallback, useEffect, useState } from "react";
import BookingList from "../components/BookingList/BookingList";
import { errorKey } from "../components/Dashboard/errors";
import { ConfirmDialog, ErrorNote, PageHead } from "../components/Dashboard/ui";
import { cancelBooking, getBookings } from "../services/bookingService";
import { useI18n } from "../i18n";

const REFRESH_MS = 15000;

function StaffBookingsPage() {
  const { t } = useI18n();
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal) => {
    try {
      const list = await getBookings(signal);
      setBookings(Array.isArray(list) ? list : []);
      setStatus("ready");
    } catch {
      if (!signal?.aborted) setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    const timer = setInterval(() => !document.hidden && load(controller.signal), REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load]);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await cancelBooking(target.id);
      setBookings((list) => list.map((b) => (b.id === target.id ? { ...b, status: "CANCELLED" } : b)));
    } catch (err) {
      setError(errorKey(err, "own.bookings.cancelError"));
    } finally {
      setBusy(false);
      setTarget(null);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHead title={t("own.bookings.title")} />
      <ErrorNote>{error ? t(error) : status === "error" && t("own.bookings.loadError")}</ErrorNote>
      {status === "loading" && <p className="text-sm text-muted">{t("own.loading")}</p>}
      {status === "ready" && <BookingList bookings={bookings} onCancel={(id) => setTarget(bookings.find((b) => b.id === id))} />}
      {target && (
        <ConfirmDialog
          title={t("own.bookings.title")}
          text={t("own.bookings.cancelConfirm", { name: target.customerName })}
          busy={busy}
          onClose={() => setTarget(null)}
          onConfirm={cancel}
        />
      )}
    </div>
  );
}

export default StaffBookingsPage;
