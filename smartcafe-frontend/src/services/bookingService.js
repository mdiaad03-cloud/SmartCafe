import api from "./api";
import { isAdmin } from "./authService";
import { isBackendUnavailable } from "../utils/backend";

const STORAGE_KEY = "smartcafe_bookings";

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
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

// Returns an object of field -> message. Empty object means the form is valid.
export function validateBooking(values, now = new Date()) {
  const errors = {};
  const name = (values.customerName || "").trim();
  const digits = (values.phone || "").replace(/[\s()+-]/g, "");
  const partySize = Number(values.partySize);

  if (name.length < 2) {
    errors.customerName = "Please enter your name.";
  }

  if (!/^\d{10,15}$/.test(digits)) {
    errors.phone = "Enter a valid phone number (10-15 digits).";
  }

  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  if (!values.bookingDate) {
    errors.bookingDate = "Pick a date.";
  } else if (values.bookingDate < today) {
    errors.bookingDate = "The date can't be in the past.";
  }

  if (!values.startTime) {
    errors.startTime = "Pick a start time.";
  } else if (values.bookingDate === today && values.startTime < `${pad(now.getHours())}:${pad(now.getMinutes())}`) {
    errors.startTime = "That time has already passed.";
  }

  if (!values.endTime) {
    errors.endTime = "The booking must end before midnight.";
  } else if (values.startTime && values.endTime <= values.startTime) {
    errors.endTime = "End time must be after the start time.";
  }

  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
    errors.partySize = "Party size must be between 1 and 20.";
  }

  return errors;
}

// Lists bookings: admins fetch all bookings from the backend; guests see
// only bookings saved on their own browser.
export async function getBookings(signal) {
  if (!isAdmin()) {
    return readLocal();
  }

  try {
    const response = await api.get("/api/bookings", { signal });
    return response.data;
  } catch (err) {
    if (isBackendUnavailable(err) && !(signal && signal.aborted)) {
      return readLocal();
    }
    throw err;
  }
}

export async function createBooking(values, signal) {
  const payload = {
    customerName: values.customerName.trim(),
    phone: values.phone.trim(),
    bookingDate: values.bookingDate,
    startTime: values.startTime,
    endTime: values.endTime,
    partySize: Number(values.partySize),
    status: "CONFIRMED",
    cafeTable: values.tableId ? { id: Number(values.tableId) } : null,
  };

  try {
    const response = await api.post("/api/bookings", payload, { signal });
    const saved = { ...payload, ...response.data };
    writeLocal([...readLocal().filter((b) => String(b.id) !== String(saved.id)), saved]);
    return response.data;
  } catch (err) {
    if (!isBackendUnavailable(err)) {
      throw err;
    }

    const saved = { ...payload, id: `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`, local: true };
    writeLocal([...readLocal(), saved]);
    return saved;
  }
}

export async function cancelBooking(bookingId, signal) {
  function cancelLocal() {
    const next = readLocal().map((b) => (String(b.id) === String(bookingId) ? { ...b, status: "CANCELLED" } : b));
    writeLocal(next);
    return next.find((b) => String(b.id) === String(bookingId)) || null;
  }

  if (String(bookingId).startsWith("local-")) {
    return cancelLocal();
  }

  const stored = readLocal().find((b) => String(b.id) === String(bookingId));
  const cancelToken = stored && stored.cancelToken ? stored.cancelToken : undefined;

  try {
    const response = await api.put(`/api/bookings/${bookingId}/status`, null, {
      params: cancelToken ? { status: "CANCELLED", cancelToken } : { status: "CANCELLED" },
      signal,
    });
    if (stored) {
      cancelLocal();
    }
    return response.data;
  } catch (err) {
    if (isBackendUnavailable(err)) {
      return cancelLocal();
    }
    throw err;
  }
}
