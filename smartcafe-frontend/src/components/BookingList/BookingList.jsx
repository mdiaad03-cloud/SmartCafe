import { useI18n } from "../../i18n";
import { dayMonthYear } from "../../utils/date";
const STATUS_STYLE = {
  CONFIRMED: "bg-mint text-ink",
  CANCELLED: "bg-pink text-ink",
};

function sortBookings(bookings) {
  return [...bookings].sort((a, b) => `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`));
}

function BookingList({ bookings = [], onCancel }) {
  const { t, label, lang } = useI18n();

  if (bookings.length === 0) {
    return <p className="text-sm text-muted">{t("booking.empty")}</p>;
  }

  return (
    <ul className="space-y-3">
      {sortBookings(bookings).map((booking) => {
        const cancelled = booking.status === "CANCELLED";
        const table = booking.cafeTable
          ? t("order.table", { n: booking.cafeTable.number ?? booking.cafeTable.id })
          : t("booking.anyTable");

        return (
          <li key={booking.id} className={`rounded-2xl border border-line bg-white p-4 ${cancelled ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p dir="auto" className="font-display font-bold text-ink truncate">{booking.customerName}</p>
                <p className="text-xs text-muted mt-0.5">
                  <bdi dir="ltr">{lang === "ar" ? dayMonthYear(booking.bookingDate) : booking.bookingDate}</bdi> ·{" "}
                  <bdi dir="ltr">
                    {String(booking.startTime).slice(0, 5)}–{String(booking.endTime).slice(0, 5)}
                  </bdi>
                </p>
                <p className="text-xs text-muted">
                  {t(booking.partySize === 1 ? "booking.guestOne" : "booking.guestMany", { n: booking.partySize })} · {table}
                  {booking.phone ? (
                    <>
                      {" · "}
                      <bdi dir="ltr">{booking.phone}</bdi>
                    </>
                  ) : null}
                </p>
              </div>

              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[booking.status] || "bg-sand text-ink"}`}>
                {label("status", booking.status)}
              </span>
            </div>

            {!cancelled && onCancel && (
              <button
                type="button"
                onClick={() => onCancel(booking.id)}
                className="mt-3 min-h-[44px] text-xs font-semibold text-coral underline cursor-pointer"
              >
                {t("booking.cancel")}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default BookingList;
