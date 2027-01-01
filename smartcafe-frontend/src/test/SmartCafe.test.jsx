import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import api from "../services/api";
import { payOrder } from "../services/orderService";
import { addMinutes, cancelBooking, createBooking, getBookings, validateBooking } from "../services/bookingService";
import { calculateCartTotals } from "../utils/pricing";
import { extractQrToken, buildTableUrl } from "../utils/qr";
import { isBackendUnavailable } from "../utils/backend";

import OrderTracker from "../components/OrderTracker/OrderTracker";
import PaymentMock from "../components/PaymentMock/PaymentMock";
import BookingForm from "../components/BookingForm/BookingForm";
import BookingList from "../components/BookingList/BookingList";
import QrScannerModal from "../components/QrScannerModal/QrScannerModal";
import DashboardOrders, { formatTime, parseOrderDate } from "../components/DashboardOrders/DashboardOrders";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import NotFoundPage from "../pages/NotFoundPage";
import AdminLoginPage from "../pages/AdminLoginPage";
import AdminRoute from "../components/AdminRoute/AdminRoute";

vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock("../services/orderService", () => ({
  payOrder: vi.fn(),
  getOrderItems: vi.fn(),
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  confirmPayment: vi.fn(),
  updateOrderStatus: vi.fn(),
  createOrder: vi.fn(),
}));

const notFound = () => Object.assign(new Error("404"), { response: { status: 404 } });
const badRequest = () => Object.assign(new Error("400"), { response: { status: 400 } });

const FUTURE = new Date("2030-01-01T10:00:00");
const validValues = {
  customerName: "Mona Ali",
  phone: "01012345678",
  bookingDate: "2030-06-01",
  startTime: "18:00",
  endTime: "19:30",
  partySize: 3,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("utils", () => {
  it("TC-01 calculates subtotal, 12% service and total", () => {
    const totals = calculateCartTotals([{ quantity: 2, menuItem: { price: 100 } }]);
    expect(totals).toEqual({ subtotal: 200, service: 24, total: 224 });
  });

  it("TC-02 extracts the table token from a full URL", () => {
    expect(extractQrToken("https://smartcafe.app/table/abc-12345678")).toBe("abc-12345678");
  });

  it("TC-03 accepts a bare token and rejects junk", () => {
    expect(extractQrToken("  1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed ")).toBe("1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed");
    expect(extractQrToken("hello world")).toBeNull();
    expect(extractQrToken("https://example.com/other")).toBeNull();
    expect(extractQrToken("")).toBeNull();
  });

  it("TC-04 builds the table URL without double slashes", () => {
    expect(buildTableUrl("tok", "https://cafe.test/")).toBe("https://cafe.test/table/tok");
  });

  it("TC-05 treats missing endpoints and network errors as unavailable", () => {
    expect(isBackendUnavailable(notFound())).toBe(true);
    expect(isBackendUnavailable(new Error("Network Error"))).toBe(true);
    expect(isBackendUnavailable(badRequest())).toBe(false);
  });
});

describe("booking rules", () => {
  it("TC-06 accepts a valid booking", () => {
    expect(validateBooking(validValues, FUTURE)).toEqual({});
  });

  it("TC-07 rejects bad name, phone, party size", () => {
    const errors = validateBooking({ ...validValues, customerName: "A", phone: "123", partySize: 0 }, FUTURE);
    expect(errors).toHaveProperty("customerName");
    expect(errors).toHaveProperty("phone");
    expect(errors).toHaveProperty("partySize");
  });

  it("TC-08 rejects a past date and a time that already passed today", () => {
    expect(validateBooking({ ...validValues, bookingDate: "2029-12-31" }, FUTURE)).toHaveProperty("bookingDate");
    expect(validateBooking({ ...validValues, bookingDate: "2030-01-01", startTime: "09:00", endTime: "10:00" }, FUTURE)).toHaveProperty("startTime");
  });

  it("TC-09 adds minutes and refuses to pass midnight", () => {
    expect(addMinutes("18:30", 90)).toBe("20:00");
    expect(addMinutes("23:00", 120)).toBeNull();
    expect(addMinutes("", 60)).toBeNull();
  });
});

describe("bookingService fallback", () => {
  it("TC-10 saves locally when /api/bookings is missing, then lists and cancels it", async () => {
    api.post.mockRejectedValue(notFound());
    api.get.mockRejectedValue(notFound());
    api.put.mockRejectedValue(notFound());

    const saved = await createBooking({ ...validValues, tableId: "" });
    expect(saved.local).toBe(true);
    expect(saved.status).toBe("CONFIRMED");

    expect(await getBookings()).toHaveLength(1);

    await cancelBooking(saved.id);
    expect((await getBookings())[0].status).toBe("CANCELLED");
  });

  it("TC-11 does not hide real server errors", async () => {
    api.post.mockRejectedValue(badRequest());
    await expect(createBooking({ ...validValues, tableId: "" })).rejects.toThrow();
  });

  it("TC-12 uses the server response when it works", async () => {
    api.post.mockResolvedValue({ data: { id: 7, status: "CONFIRMED" } });
    expect(await createBooking({ ...validValues, tableId: 2 })).toEqual({ id: 7, status: "CONFIRMED" });
    expect(api.post.mock.calls[0][1].cafeTable).toEqual({ id: 2 });
  });
});

describe("OrderTracker", () => {
  it("TC-13 marks the current step and finished steps", () => {
    render(<OrderTracker status="PREPARING" />);
    const steps = screen.getAllByRole("listitem");
    expect(steps[0]).toHaveAttribute("data-state", "done");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[2]).toHaveAttribute("data-state", "upcoming");
  });

  it("TC-14 shows the ready message", () => {
    render(<OrderTracker status="READY" />);
    expect(screen.getByRole("status")).toHaveTextContent(/pick it up/i);
  });

  it("TC-15 falls back to the first step for an unknown status", () => {
    render(<OrderTracker status="WHATEVER" />);
    expect(screen.getAllByRole("listitem")[0]).toHaveAttribute("aria-current", "step");
  });
});

describe("PaymentMock", () => {
  it("TC-16 requests payment with the chosen method and does not show paid", async () => {
    payOrder.mockResolvedValue({ paymentStatus: "REQUESTED", paymentMethod: "CARD" });
    const onRequested = vi.fn();
    render(<PaymentMock orderId={5} amount={224} paymentStatus="UNPAID" onRequested={onRequested} />);

    fireEvent.click(screen.getByLabelText("Card"));
    fireEvent.click(screen.getByRole("button", { name: /pay 224 egp at the bar/i }));

    await waitFor(() => expect(onRequested).toHaveBeenCalledWith({ paymentStatus: "REQUESTED", paymentMethod: "CARD" }));
    expect(payOrder).toHaveBeenCalledWith(5, "CARD");
    expect(screen.queryByText(/paid ✓/i)).toBeNull();
  });

  it("TC-17 shows an error and no paid state when the pay endpoint answers 404", async () => {
    payOrder.mockRejectedValue(notFound());
    const onRequested = vi.fn();
    render(<PaymentMock orderId={6} amount={100} onRequested={onRequested} />);
    fireEvent.click(screen.getByRole("button", { name: /pay 100 egp/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/payment failed/i);
    expect(screen.queryByText(/paid ✓/i)).toBeNull();
    expect(onRequested).not.toHaveBeenCalled();
  });

  it("TC-18 shows an error and no paid state on a network failure", async () => {
    payOrder.mockRejectedValue(new Error("Network Error"));
    render(<PaymentMock orderId={7} amount={100} />);
    fireEvent.click(screen.getByRole("button", { name: /pay 100 egp/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/payment failed/i);
    expect(screen.queryByText(/paid ✓/i)).toBeNull();
  });

  it("TC-19 shows waiting for a request and paid only when the server says so", () => {
    localStorage.setItem("smartcafe_paid_orders", JSON.stringify({ 8: { method: "CASH" } }));
    const { rerender } = render(<PaymentMock orderId={8} amount={100} paymentStatus={null} />);
    expect(screen.queryByText(/paid ✓/i)).toBeNull();

    rerender(<PaymentMock orderId={8} amount={100} paymentStatus="REQUESTED" paymentMethod="WALLET" />);
    expect(screen.getByRole("status")).toHaveTextContent(/waiting for staff to confirm.*mobile wallet.*100 egp/i);

    rerender(<PaymentMock orderId={8} amount={100} paymentStatus="PAID" paymentMethod="WALLET" />);
    expect(screen.getByRole("status")).toHaveTextContent(/paid ✓.*confirmed by staff/i);
  });
});

describe("BookingForm and BookingList", () => {
  it("TC-20 blocks an empty submit and shows errors", async () => {
    const onSubmit = vi.fn();
    render(<BookingForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: /book table/i }));
    expect(await screen.findByText(/please enter your name/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("TC-21 submits a valid form with a computed end time", async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<BookingForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: "Mona Ali" } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "01012345678" } });
    fireEvent.change(screen.getByLabelText(/^date/i), { target: { value: "2099-01-01" } });
    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: "18:00" } });
    fireEvent.click(screen.getByRole("button", { name: /book table/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ customerName: "Mona Ali", startTime: "18:00", endTime: "19:30" });
  });

  it("TC-22 lists bookings and cancels one", () => {
    const onCancel = vi.fn();
    const bookings = [
      { id: 1, customerName: "Sara", bookingDate: "2030-01-02", startTime: "10:00", endTime: "11:00", partySize: 1, status: "CONFIRMED" },
      { id: 2, customerName: "Omar", bookingDate: "2030-01-01", startTime: "10:00", endTime: "11:00", partySize: 2, status: "CANCELLED" },
    ];
    render(<BookingList bookings={bookings} onCancel={onCancel} />);

    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Omar");
    expect(screen.getAllByRole("button", { name: /cancel booking/i })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /cancel booking/i }));
    expect(onCancel).toHaveBeenCalledWith(1);
  });

  it("TC-23 shows an empty state", () => {
    render(<BookingList bookings={[]} />);
    expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
  });
});

describe("QrScannerModal", () => {
  it("TC-24 renders nothing when closed", () => {
    render(<QrScannerModal isOpen={false} onClose={() => {}} onResult={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("TC-25 falls back to manual entry when there is no camera", async () => {
    const onResult = vi.fn();
    render(<QrScannerModal isOpen onClose={() => {}} onResult={onResult} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/camera/i);

    fireEvent.change(screen.getByLabelText(/paste the table link/i), {
      target: { value: "https://cafe.test/table/1b9d6bcd-bbfd-4b2d" },
    });
    fireEvent.click(screen.getByRole("button", { name: /open table/i }));
    expect(onResult).toHaveBeenCalledWith("1b9d6bcd-bbfd-4b2d");
  });

  it("TC-26 rejects an invalid manual code and closes on Escape", () => {
    const onClose = vi.fn();
    const onResult = vi.fn();
    render(<QrScannerModal isOpen onClose={onClose} onResult={onResult} />);

    fireEvent.change(screen.getByLabelText(/paste the table link/i), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: /open table/i }));
    expect(onResult).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Dashboard", () => {
  const orders = [
    { id: 1, status: "READY", total: 50, createdAt: "2030-01-01T10:00:00", tableSession: { cafeTable: { id: 1, number: 1 } } },
    { id: 2, status: "PENDING", total: 80, createdAt: "2030-01-01T10:05:00", tableSession: { cafeTable: { id: 2, number: 2 } } },
    { id: 3, status: "PREPARING", total: 60, createdAt: "2030-01-01T10:02:00", tableSession: { cafeTable: { id: 3, number: 3 } } },
  ];

  it("TC-27 shows active orders first, oldest first, ready last", () => {
    render(<DashboardOrders orders={orders} onStatusChange={() => {}} />);
    const cards = screen.getAllByRole("listitem");
    expect(cards[0]).toHaveTextContent("#3");
    expect(cards[1]).toHaveTextContent("#2");
    expect(cards[2]).toHaveTextContent("#1");
  });

  it("TC-28 moves an order to the next status", () => {
    const onStatusChange = vi.fn();
    render(<DashboardOrders orders={orders} onStatusChange={onStatusChange} />);

    fireEvent.click(screen.getByRole("button", { name: /start preparing/i }));
    expect(onStatusChange).toHaveBeenCalledWith(2, "PREPARING");

    fireEvent.click(screen.getByRole("button", { name: /mark ready/i }));
    expect(onStatusChange).toHaveBeenCalledWith(3, "READY");
  });

  it("TC-29 filters by status", () => {
    render(<DashboardOrders orders={orders} onStatusChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Pending" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText(/#2/)).toBeInTheDocument();
  });

  it("TC-30 shows tables with state, open orders and ends a session", () => {
    const onEndSession = vi.fn();
    const tables = [
      { id: 2, number: 2, seats: 4, status: "OCCUPIED" },
      { id: 1, number: 1, seats: 2, status: "AVAILABLE" },
    ];
    render(<DashboardTables tables={tables} orders={orders} onEndSession={onEndSession} />);

    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Table 1");
    expect(screen.getByText(/1 open order/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /end session/i }));
    expect(onEndSession).toHaveBeenCalledWith(2);
  });

  it("parses naive UTC timestamps and Z-suffixed timestamps as UTC", () => {
    expect(parseOrderDate("2026-12-13T17:32:19.426366").toISOString()).toBe("2026-12-13T17:32:19.426Z");
    expect(parseOrderDate("2026-12-13T17:32:19.426Z").toISOString()).toBe("2026-12-13T17:32:19.426Z");
    expect(formatTime("")).toBe("");
    expect(formatTime(null)).toBe("");
  });
});

describe("NotFoundPage", () => {
  it("TC-31 shows a message and a link back to the menu", () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to menu/i })).toHaveAttribute("href", "/");
  });
});

// A JWT-shaped token whose payload only needs a future "exp" for the client check.
function fakeToken(expSeconds) {
  const payload = btoa(JSON.stringify({ sub: "admin@smartcafe.com", role: "ADMIN", exp: expSeconds }));
  return `header.${payload}.signature`;
}

function renderAdminRoutes(start) {
  return render(
    <MemoryRouter initialEntries={[start]}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/dashboard"
          element={
            <AdminRoute>
              <p>Secret dashboard</p>
            </AdminRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("Admin login", () => {
  it("TC-32 renders the login form with labelled fields", () => {
    renderAdminRoutes("/admin/login");
    expect(screen.getByRole("heading", { name: /admin login/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("TC-33 shows an error and saves nothing when the login fails", async () => {
    api.post.mockRejectedValueOnce(Object.assign(new Error("401"), { response: { status: 401 } }));
    renderAdminRoutes("/admin/login");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@smartcafe.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/invalid email or password/i);
    expect(api.post).toHaveBeenCalledWith("/api/auth/login", { email: "admin@smartcafe.com", password: "wrong" });
    expect(localStorage.getItem("smartcafe_token")).toBeNull();
  });

  it("TC-34 saves the token and opens the dashboard on success", async () => {
    const token = fakeToken(Math.floor(Date.now() / 1000) + 3600);
    api.post.mockResolvedValueOnce({ data: { token, email: "admin@smartcafe.com", name: "Admin", role: "ADMIN" } });
    renderAdminRoutes("/admin/login");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@smartcafe.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "right" } });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Secret dashboard")).toBeInTheDocument();
    expect(localStorage.getItem("smartcafe_token")).toBe(token);
    expect(localStorage.getItem("smartcafe_role")).toBe("ADMIN");
  });
});

describe("AdminRoute", () => {
  it("TC-35 redirects to the login page when there is no token", () => {
    renderAdminRoutes("/dashboard");
    expect(screen.queryByText("Secret dashboard")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /admin login/i })).toBeInTheDocument();
  });

  it("TC-36 redirects when the saved token has expired", () => {
    localStorage.setItem("smartcafe_token", fakeToken(Math.floor(Date.now() / 1000) - 60));
    localStorage.setItem("smartcafe_role", "ADMIN");
    renderAdminRoutes("/dashboard");
    expect(screen.getByRole("heading", { name: /admin login/i })).toBeInTheDocument();
  });

  it("TC-37 shows the page to a logged-in admin", () => {
    localStorage.setItem("smartcafe_token", fakeToken(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("smartcafe_role", "ADMIN");
    renderAdminRoutes("/dashboard");
    expect(screen.getByText("Secret dashboard")).toBeInTheDocument();
  });

  it("TC-38 shows booking phone only when present and accepts unpadded JWT payloads", () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    const rawPayload = btoa(JSON.stringify({ sub: "a@b.co", role: "ADMIN", exp: future })).replace(/=+$/, "");
    localStorage.setItem("smartcafe_token", `header.${rawPayload}.sig`);
    localStorage.setItem("smartcafe_role", "ADMIN");
    renderAdminRoutes("/dashboard");
    expect(screen.getByText("Secret dashboard")).toBeInTheDocument();

    render(
      <BookingList
        bookings={[
          { id: 10, customerName: "Mona", phone: "01012345678", bookingDate: "2030-01-01", startTime: "18:00", endTime: "19:30", partySize: 2, status: "CONFIRMED" },
          { id: 11, customerName: "Ali", phone: null, bookingDate: "2030-01-02", startTime: "18:00", endTime: "19:30", partySize: 2, status: "CONFIRMED" },
        ]}
      />
    );
    expect(screen.getByText(/01012345678/)).toBeInTheDocument();
    expect(screen.queryByText(/null/)).not.toBeInTheDocument();
  });

  it("TC-39 requires manual table selection and disables tables too small for party size", async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    const tables = [
      { id: 1, number: 1, seats: 2 },
      { id: 2, number: 2, seats: 4 },
    ];
    render(<BookingForm tables={tables} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: "Mona Ali" } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "01012345678" } });
    fireEvent.change(screen.getByLabelText(/^date/i), { target: { value: "2099-01-01" } });
    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: "18:00" } });
    fireEvent.change(screen.getByLabelText(/party size/i), { target: { value: "3" } });

    fireEvent.click(screen.getByRole("button", { name: /book table/i }));
    expect(await screen.findByText(/please select a table/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    const smallOption = screen.getByRole("option", { name: /table 1/i });
    expect(smallOption).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/select table/i), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /book table/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ tableId: "2" });
  });
});
