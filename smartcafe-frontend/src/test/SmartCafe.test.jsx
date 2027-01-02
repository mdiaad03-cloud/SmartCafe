import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import api from "../services/api";
import { payOrder } from "../services/orderService";
import { addMinutes, cancelBooking, createBooking, getBookings, validateBooking } from "../services/bookingService";
import { calculateCartTotals } from "../utils/pricing";
import { extractQrToken, buildTableUrl } from "../utils/qr";

import OrderTracker from "../components/OrderTracker/OrderTracker";
import PaymentMock from "../components/PaymentMock/PaymentMock";
import BookingForm from "../components/BookingForm/BookingForm";
import BookingList from "../components/BookingList/BookingList";
import QrScannerModal from "../components/QrScannerModal/QrScannerModal";
import NotFoundPage from "../pages/NotFoundPage";

vi.mock("../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock("../services/orderService", () => ({
  payOrder: vi.fn(),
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
  it("TC-01 calculates subtotal, the cafe's service and total", () => {
    const totals = calculateCartTotals([{ quantity: 2, menuItem: { price: 100 } }], 0.12);
    expect(totals).toEqual({ subtotal: 200, service: 24, total: 224 });
    // HALF_UP to 2 decimals, like the backend: 10.25 * 0.10 = 1.025 -> 1.03
    expect(calculateCartTotals([{ quantity: 1, unitPrice: 10.25 }], 0.1)).toEqual({ subtotal: 10.25, service: 1.03, total: 11.28 });
    expect(calculateCartTotals([{ quantity: 3, unitPrice: 33.35 }])).toEqual({ subtotal: 100.05, service: 0, total: 100.05 });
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

  it("accepts existing table links but rejects paths inside the token", () => {
    const root = "https://smartcafe-web.smartcafe-frontend.workers.dev";
    expect(extractQrToken(buildTableUrl("table-123456", root))).toBe("table-123456");
    expect(extractQrToken(root + "/table/abc%2Fdefghij")).toBeNull();
    expect(extractQrToken(root + "/table/not%3Fa-token")).toBeNull();
  });

  it("TC-04 builds the table URL without double slashes", () => {
    expect(buildTableUrl("tok", "https://cafe.test/")).toBe("https://cafe.test/table/tok");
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

describe("bookingService", () => {
  it("TC-10 never reports a booking the server did not save", async () => {
    for (const error of [notFound(), new Error("Network Error"), badRequest()]) {
      api.post.mockRejectedValueOnce(error);
      await expect(createBooking({ ...validValues, tableId: "" })).rejects.toThrow();
    }
    api.post.mockResolvedValueOnce({ data: "<html>" });
    await expect(createBooking({ ...validValues, tableId: "" })).rejects.toThrow();
    expect(await getBookings()).toEqual([]);
  });

  it("TC-11 keeps the id and cancel token, then cancels with them", async () => {
    api.post.mockResolvedValue({ data: { id: 7, status: "CONFIRMED", cancelToken: "ct" } });
    await createBooking({ ...validValues, tableId: 2 });
    expect(api.post.mock.calls[0][1].cafeTable).toEqual({ id: 2 });
    expect(await getBookings()).toMatchObject([{ id: 7, cancelToken: "ct" }]);

    api.put.mockRejectedValueOnce(new Error("Network Error"));
    await expect(cancelBooking(7)).rejects.toThrow();
    expect((await getBookings())[0].status).toBe("CONFIRMED");

    api.put.mockResolvedValue({ data: {} });
    await cancelBooking(7);
    expect(api.put).toHaveBeenLastCalledWith("/api/bookings/7/status", null, { params: { status: "CANCELLED", cancelToken: "ct" }, signal: undefined });
    expect((await getBookings())[0].status).toBe("CANCELLED");
  });

  it("TC-12 drops the fake bookings the old browser-only fallback saved", async () => {
    localStorage.setItem("smartcafe_bookings", JSON.stringify([{ id: "local-1", local: true }]));
    expect(await getBookings()).toEqual([]);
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
    expect(screen.getByRole("status")).toHaveTextContent(/your order is ready/i);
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
    fireEvent.click(screen.getByRole("button", { name: /pay 224 egp to the cashier/i }));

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

  it("TC-38 shows booking phone only when present", () => {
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

describe("NotFoundPage", () => {
  it("TC-31 shows a message and a link back to the menu", () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to menu/i })).toHaveAttribute("href", "/menu");
  });
});
