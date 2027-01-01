import { useEffect, useState } from "react";
import BookingForm from "../components/BookingForm/BookingForm";
import BookingList from "../components/BookingList/BookingList";
import { cancelBooking, createBooking, getBookings } from "../services/bookingService";
import { getTables } from "../services/tableService";
import { useCafe } from "../context/cafe";
import { useI18n } from "../i18n";

function BookingPage() {
  const { t, errorText } = useI18n();
  const { cafe, missing, closed } = useCafe();
  const [bookings, setBookings] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const disabled = cafe?.bookingEnabled === false;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const found = await getBookings(controller.signal);
        if (!controller.signal.aborted) {
          setBookings(found);
        }
      } catch {
        if (!controller.signal.aborted) {
          setMessage({ type: "error", key: "error.loadBookings" });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }

      // The table picker is optional, so a failure here is silent.
      try {
        const found = await getTables(controller.signal);
        if (!controller.signal.aborted) {
          setTables(found);
        }
      } catch {
        // ignore
      }
    }

    load();

    return () => controller.abort();
  }, [cafe?.slug]);

  async function handleSubmit(values) {
    setSubmitting(true);
    setMessage(null);

    try {
      const saved = await createBooking(values);
      setBookings((prev) => [...prev, saved]);
      setMessage({ type: "success", key: "booking.success" });
      return true;
    } catch (err) {
      setMessage({ type: "error", key: "booking.failed", raw: err?.response?.data?.error });
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(bookingId) {
    try {
      const updated = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) => (String(b.id) === String(bookingId) ? { ...b, ...(updated || {}), status: "CANCELLED" } : b))
      );
    } catch {
      setMessage({ type: "error", key: "booking.cancelFailed" });
    }
  }

  return (
    <div className="container py-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <section className="rounded-[28px] bg-white border border-line p-6 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-ink mb-1">{t("booking.title")}</h1>
        <p className="text-xs text-muted mb-5">{t("booking.subtitle")}</p>

        {message && (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={`mb-4 rounded-xl px-3 py-2 text-xs ${message.type === "error" ? "bg-pink text-ink" : "bg-mint text-ink"}`}
          >
            {message.type === "error" ? errorText(message.raw, message.key) : t(message.key)}
          </p>
        )}

        {missing ? (
          <p className="text-sm text-muted">{t("booking.noCafe")}</p>
        ) : disabled ? (
          <p role="status" className="rounded-xl bg-sand px-3 py-3 text-sm text-ink">{t("booking.disabled")}</p>
        ) : (
          <BookingForm tables={tables} onSubmit={handleSubmit} submitting={submitting} disabled={closed} />
        )}
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-ink mb-4">{t("booking.yours")}</h2>
        {loading ? <p className="text-sm text-muted">{t("booking.loading")}</p> : <BookingList bookings={bookings} onCancel={handleCancel} />}
      </section>
    </div>
  );
}

export default BookingPage;
