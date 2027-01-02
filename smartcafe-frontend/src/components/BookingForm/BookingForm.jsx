import { useState } from "react";
import Button from "../ui/Button";
import { addMinutes, validateBooking } from "../../services/bookingService";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
import { dayMonthYear } from "../../utils/date";

const DURATIONS = [
  { minutes: 60, label: "booking.d60" },
  { minutes: 90, label: "booking.d90" },
  { minutes: 120, label: "booking.d120" },
  { minutes: 180, label: "booking.d180" },
];

const EMPTY = {
  customerName: "",
  phone: "",
  bookingDate: "",
  startTime: "",
  duration: 90,
  partySize: 2,
  tableId: "",
};

const inputClass =
  "w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral";

function Field({ id, label, error, children }) {
  const { t } = useI18n();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-coral mt-1">
          {t(error)}
        </p>
      )}
    </div>
  );
}

function BookingForm({ tables = [], onSubmit, submitting = false, disabled = false }) {
  const { t, lang } = useI18n();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  function update(field) {
    return (event) => setValues((prev) => ({ ...prev, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const endTime = addMinutes(values.startTime, values.duration);
    const payload = { ...values, endTime };
    const found = validateBooking(payload);
    if (tables.length > 0 && !values.tableId) {
      found.tableId = "booking.err.table";
    }

    setErrors(found);

    if (Object.keys(found).length > 0) {
      return;
    }

    const ok = await onSubmit(payload);

    if (ok !== false) {
      setValues(EMPTY);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={t("booking.title")} className="space-y-4">
      <Field id="booking-name" label={t("booking.name")} error={errors.customerName}>
        <input id="booking-name" dir={autoDir(values.customerName)} className={inputClass} value={values.customerName} onChange={update("customerName")} autoComplete="name" />
      </Field>

      <Field id="booking-phone" label={t("booking.phone")} error={errors.phone}>
        <input id="booking-phone" type="tel" dir="ltr" className={`${inputClass} rtl:text-right`} value={values.phone} onChange={update("phone")} autoComplete="tel" />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id="booking-date" label={t("booking.date")} error={errors.bookingDate}>
          <input id="booking-date" type="date" className={inputClass} value={values.bookingDate} onChange={update("bookingDate")} />
          {lang === "ar" && values.bookingDate && (
            <bdi dir="ltr" className="block text-xs text-muted mt-1">{dayMonthYear(values.bookingDate)}</bdi>
          )}
        </Field>

        <Field id="booking-time" label={t("booking.start")} error={errors.startTime}>
          <input id="booking-time" type="time" className={inputClass} value={values.startTime} onChange={update("startTime")} />
        </Field>

        <Field id="booking-duration" label={t("booking.duration")} error={errors.endTime}>
          <select id="booking-duration" className={inputClass} value={values.duration} onChange={update("duration")}>
            {DURATIONS.map((d) => (
              <option key={d.minutes} value={d.minutes}>
                {t(d.label)}
              </option>
            ))}
          </select>
        </Field>

        <Field id="booking-party" label={t("booking.party")} error={errors.partySize}>
          <input id="booking-party" type="number" min="1" max="20" className={inputClass} value={values.partySize} onChange={update("partySize")} />
        </Field>
      </div>

      {tables.length > 0 && (
        <Field id="booking-table" label={t("booking.selectTable")} error={errors.tableId}>
          <select id="booking-table" className={inputClass} value={values.tableId} onChange={update("tableId")}>
            <option value="">{t("booking.choose")}</option>
            {tables.map((table) => {
              const tooSmall = table.seats < Number(values.partySize);
              return (
                <option key={table.id} value={table.id} disabled={tooSmall}>
                  {t("booking.option", { n: table.number, seats: table.seats })}
                  {tooSmall ? t("booking.tooSmall") : ""}
                </option>
              );
            })}
          </select>
        </Field>
      )}

      <Button type="submit" disabled={submitting || disabled} className="w-full min-h-[44px] disabled:opacity-60">
        {submitting ? t("booking.submitting") : t("booking.submit")}
      </Button>
    </form>
  );
}

export default BookingForm;
