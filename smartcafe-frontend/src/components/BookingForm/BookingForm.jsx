import { useState } from "react";
import Button from "../ui/Button";
import { addMinutes, validateBooking } from "../../services/bookingService";

const DURATIONS = [
  { minutes: 60, label: "1 hour" },
  { minutes: 90, label: "1.5 hours" },
  { minutes: 120, label: "2 hours" },
  { minutes: 180, label: "3 hours" },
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
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-coral mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

function BookingForm({ tables = [], onSubmit, submitting = false }) {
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
      found.tableId = "Please select a table.";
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
    <form onSubmit={handleSubmit} noValidate aria-label="Book a table" className="space-y-4">
      <Field id="booking-name" label="Your name" error={errors.customerName}>
        <input id="booking-name" className={inputClass} value={values.customerName} onChange={update("customerName")} autoComplete="name" />
      </Field>

      <Field id="booking-phone" label="Phone number" error={errors.phone}>
        <input id="booking-phone" type="tel" className={inputClass} value={values.phone} onChange={update("phone")} autoComplete="tel" />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id="booking-date" label="Date" error={errors.bookingDate}>
          <input id="booking-date" type="date" className={inputClass} value={values.bookingDate} onChange={update("bookingDate")} />
        </Field>

        <Field id="booking-time" label="Start time" error={errors.startTime}>
          <input id="booking-time" type="time" className={inputClass} value={values.startTime} onChange={update("startTime")} />
        </Field>

        <Field id="booking-duration" label="Duration" error={errors.endTime}>
          <select id="booking-duration" className={inputClass} value={values.duration} onChange={update("duration")}>
            {DURATIONS.map((d) => (
              <option key={d.minutes} value={d.minutes}>
                {d.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="booking-party" label="Party size" error={errors.partySize}>
          <input id="booking-party" type="number" min="1" max="20" className={inputClass} value={values.partySize} onChange={update("partySize")} />
        </Field>
      </div>

      {tables.length > 0 && (
        <Field id="booking-table" label="Select table" error={errors.tableId}>
          <select id="booking-table" className={inputClass} value={values.tableId} onChange={update("tableId")}>
            <option value="">Choose a table...</option>
            {tables.map((t) => {
              const tooSmall = t.seats < Number(values.partySize);
              return (
                <option key={t.id} value={t.id} disabled={tooSmall}>
                  Table {t.number} · {t.seats} seats{tooSmall ? " (too small)" : ""}
                </option>
              );
            })}
          </select>
        </Field>
      )}

      <Button type="submit" disabled={submitting} className="w-full min-h-[44px] disabled:opacity-60">
        {submitting ? "Booking..." : "Book table"}
      </Button>
    </form>
  );
}

export default BookingForm;
