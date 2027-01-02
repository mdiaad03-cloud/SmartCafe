import api from "./api";
import { getCafeSlug, isStaffPath } from "../utils/guestSession";

const STORAGE_KEY = "smartcafe_bookings";

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // "local-" entries came from the old browser-only fallback and never reached a cafe.
    return (raw ? JSON.parse(raw) : []).filter((b) => !String(b.id).startsWith("local-"));
  } catch {
    return [];
  }
}

function writeLocal(bookings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // Storage can be full or blocked; the booking just won't survive a reload.
  }
}

function pad(n) {
  return String(n).padStart(2, "0");
}

// "18:30" + 90 minutes -> "20:00". Returns null if it would pass midnight.
export function addMinutes(time, minutes) {
  const match = /^(\d{2}):(\d{2})$/.exec(time || "");

  if (!match) {
    return null;
  }

  const total = Number(match[1]) * 60 + Number(match[2]) + Number(minutes);

  if (total >= 24 * 60) {
    return null;
  }

  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

// Returns an object of field -> i18n key. Empty object means the form is valid.
export function validateBooking(values, now = new Date()) {
  const errors = {};
  const name = (values.customerName || "").trim();
  const digits = (values.phone || "").replace(/[\s()+-]/g, "");
  const partySize = Number(values.partySize);

  if (name.length < 2) {
    errors.customerName = "booking.err.name";
  }

  if (!/^\d{10,15}$/.test(digits)) {
    errors.phone = "booking.err.phone";
  }

  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  if (!values.bookingDate) {
    errors.bookingDate = "booking.err.date";
  } else if (values.bookingDate < today) {
    errors.bookingDate = "booking.err.pastDate";
  }

  if (!values.startTime) {
    errors.startTime = "booking.err.start";
  } else if (values.bookingDate === today && values.startTime < `${pad(now.getHours())}:${pad(now.getMinutes())}`) {
    errors.startTime = "booking.err.pastTime";
  }

  if (!values.endTime) {
    errors.endTime = "booking.err.midnight";
  } else if (values.startTime && values.endTime <= values.startTime) {
    errors.endTime = "booking.err.endAfter";
  }

  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
    errors.partySize = "booking.err.party";
  }

  return errors;
}

// Staff pages list the cafe's bookings; guests see the ones made in this browser for this cafe.
export async function getBookings(signal) {
  if (isStaffPath()) {
    const response = await api.get("/api/bookings", { signal });
    return response.data;
  }
  const slug = getCafeSlug();
  return readLocal().filter((b) => !b.cafeSlug || b.cafeSlug === slug);
}

// Resolves only when the server saved the booking.
export async function createBooking(values, signal) {
  const payload = {
    customerName: values.customerName.trim(),
    phone: values.phone.trim(),
    bookingDate: values.bookingDate,
    startTime: values.startTime,
    endTime: values.endTime,
    partySize: Number(values.partySize),
    cafeTable: values.tableId ? { id: Number(values.tableId) } : null,
  };

  const { data } = await api.post("/api/bookings", payload, { signal });
  if (!data || !data.id) {
    throw new Error("booking was not saved");
  }
  const saved = { ...payload, status: "CONFIRMED", ...data, cafeSlug: getCafeSlug() };
  writeLocal([...readLocal().filter((b) => String(b.id) !== String(saved.id)), saved]);
  return saved;
}

export async function cancelBooking(bookingId, signal) {
  const stored = readLocal().find((b) => String(b.id) === String(bookingId));
  const cancelToken = stored?.cancelToken;

  const response = await api.put(`/api/bookings/${bookingId}/status`, null, {
    params: cancelToken ? { status: "CANCELLED", cancelToken } : { status: "CANCELLED" },
    signal,
  });
  if (stored) {
    writeLocal(readLocal().map((b) => (String(b.id) === String(bookingId) ? { ...b, status: "CANCELLED" } : b)));
  }
  return response.data;
}
