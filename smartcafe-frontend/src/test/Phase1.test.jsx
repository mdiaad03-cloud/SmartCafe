import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import App from "../App";
import OrderPage from "../pages/OrderPage";
import OrderTracker from "../components/OrderTracker/OrderTracker";
import DashboardPage from "../pages/DashboardPage";
import DashboardOrders from "../components/DashboardOrders/DashboardOrders";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import ProductCard from "../components/ProductCard/ProductCard";
import { getCategories, getMenuItems } from "../services/menuService";
import { getTableByToken, getTables, startSession } from "../services/tableService";
import { addToCart, getCart } from "../services/cartService";
import { confirmPayment, createOrder, getOrder, getOrderItems, getOrders, payOrder, updateOrderStatus } from "../services/orderService";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
vi.mock("../services/tableService", () => ({
  getTableByToken: vi.fn(),
  startSession: vi.fn(),
  getTables: vi.fn(),
  endSession: vi.fn(),
}));
vi.mock("../services/cartService", () => ({ getCart: vi.fn(), addToCart: vi.fn(), removeFromCart: vi.fn() }));
vi.mock("../services/orderService", () => ({
  getOrder: vi.fn(),
  getOrders: vi.fn(),
  getOrderItems: vi.fn(),
  payOrder: vi.fn(),
  confirmPayment: vi.fn(),
  updateOrderStatus: vi.fn(),
  createOrder: vi.fn(),
}));
vi.mock("../services/bookingService", async (original) => ({
  ...(await original()),
  getBookings: vi.fn().mockResolvedValue([]),
}));

const httpError = (status, error) =>
  Object.assign(new Error(String(status)), { response: { status, data: error ? { error } : {} } });

const ENDED = "Your table session has ended. Scan the table QR code again.";
const stored = () => JSON.parse(localStorage.getItem("smartcafe_session"));
const saveSession = (extra) =>
  localStorage.setItem(
    "smartcafe_session",
    JSON.stringify({ sessionId: 9, tableId: 2, tableNumber: 2, sessionToken: "secret", ...extra })
  );
const cartLine = { id: 1, quantity: 2, addedBy: "Mona", menuItem: { id: 1, name: "Latte", price: 100 } };

beforeEach(() => {
  vi.resetAllMocks();
  getCategories.mockResolvedValue([]);
  getMenuItems.mockResolvedValue([{ id: 1, name: "Latte", price: 100 }]);
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("table session", () => {
  it("saves the session token before loading the cart", async () => {
    window.history.pushState({}, "", "/table/tok-12345678");
    getTableByToken.mockResolvedValue({ id: 2, number: 2 });
    startSession.mockResolvedValue({ id: 9, sessionToken: "secret" });
    let tokenAtCartLoad;
    getCart.mockImplementation(async () => {
      tokenAtCartLoad = stored()?.sessionToken;
      return [];
    });

    render(<App />);

    await waitFor(() => expect(getCart).toHaveBeenCalledWith(9));
    expect(tokenAtCartLoad).toBe("secret");
    expect(startSession).toHaveBeenCalledWith("tok-12345678");
    expect(stored()).toMatchObject({ sessionId: 9, qrToken: "tok-12345678" });
  });

  it("ignores a stored session that has no token", async () => {
    saveSession({ sessionToken: undefined });
    render(<App />);
    expect(await screen.findByRole("button", { name: "Add Latte" })).toBeEnabled();
    expect(getCart).not.toHaveBeenCalled();
  });

  it("clears an ended session and keeps the menu browsable", async () => {
    saveSession();
    getCart.mockRejectedValue(httpError(403));
    render(<App />);

    expect(await screen.findByText(ENDED)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Latte" })).toBeEnabled();
    expect(localStorage.getItem("smartcafe_session")).toBeNull();
  });

  it("keeps the session on a network error while loading", async () => {
    saveSession();
    getCart.mockRejectedValue(new Error("Network Error"));
    render(<App />);

    expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(stored().sessionToken).toBe("secret");
  });

  it("stays silent on polling network errors and clears on a polling 403", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveSession();
    getCart.mockResolvedValue([cartLine]);
    render(<App />);
    expect(await screen.findByText("Table order • 2")).toBeInTheDocument();

    getCart.mockRejectedValue(new Error("Network Error"));
    await act(() => vi.advanceTimersByTimeAsync(3100));
    expect(screen.getByText("Table order • 2")).toBeInTheDocument();
    expect(screen.queryByText(ENDED)).toBeNull();
    expect(stored().sessionToken).toBe("secret");

    getCart.mockRejectedValue(httpError(403));
    await act(() => vi.advanceTimersByTimeAsync(3100));
    expect(screen.getByText(ENDED)).toBeInTheDocument();
    expect(screen.getByText("Table order • 0")).toBeInTheDocument();
    expect(localStorage.getItem("smartcafe_session")).toBeNull();
  });

  it("keeps the note through the name popup and shows the backend error", async () => {
    saveSession();
    getCart.mockResolvedValue([]);
    addToCart.mockRejectedValueOnce(httpError(400, "Latte is sold out")).mockResolvedValue({});
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Add note" }));
    fireEvent.change(screen.getByLabelText("Note for Latte"), { target: { value: "no sugar" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));
    fireEvent.change(screen.getByPlaceholderText("e.g. Mohamed"), { target: { value: "Mona" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Latte is sold out")).toBeInTheDocument();
    expect(addToCart).toHaveBeenCalledWith(9, 1, 1, "no sugar", "Mona");

    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));
    await waitFor(() => expect(screen.queryByText("Latte is sold out")).toBeNull());
  });

  it("clears the session when adding answers 403", async () => {
    saveSession();
    localStorage.setItem("smartcafe_name", "Mona");
    getCart.mockResolvedValue([]);
    addToCart.mockRejectedValue(httpError(403));
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Add Latte" }));
    expect(await screen.findByText(ENDED)).toBeInTheDocument();
    expect(localStorage.getItem("smartcafe_session")).toBeNull();
  });
});

describe("session ended by staff", () => {
  beforeEach(() => {
    saveSession();
    localStorage.setItem("smartcafe_name", "Mona");
    getCart.mockResolvedValue([cartLine]);
  });

  const expectCleared = async () => {
    expect(await screen.findByText(ENDED)).toBeInTheDocument();
    expect(screen.getByText("Table order • 0")).toBeInTheDocument();
    expect(localStorage.getItem("smartcafe_session")).toBeNull();
  };

  it("clears the session when add answers 400 session is not active", async () => {
    addToCart.mockRejectedValue(httpError(400, "session is not active"));
    render(<App />);
    await screen.findByText("Table order • 2");
    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));
    await expectCleared();
    expect(screen.queryByText("session is not active")).toBeNull();
  });

  it("clears the session when createOrder answers 404 session not found", async () => {
    createOrder.mockRejectedValue(httpError(404, "session not found"));
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /send order to the bar/i }));
    await expectCleared();
    expect(screen.queryByText("session not found")).toBeNull();
  });

  it("clears the session when loading the cart answers 404 session not found", async () => {
    getCart.mockRejectedValue(httpError(404, "session not found"));
    render(<App />);
    await expectCleared();
  });

  it("shows any other 400 and keeps the session", async () => {
    addToCart.mockRejectedValue(httpError(400, "Latte is sold out"));
    render(<App />);
    await screen.findByText("Table order • 2");
    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));
    expect(await screen.findByText("Latte is sold out")).toBeInTheDocument();
    expect(screen.queryByText(ENDED)).toBeNull();
    expect(stored().sessionToken).toBe("secret");
  });
});

describe("rescanning the same table", () => {
  const TOKEN = "tok-12345678";
  const rescan = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Scan QR" }));
    fireEvent.change(await screen.findByLabelText(/paste the table link/i), { target: { value: TOKEN } });
    fireEvent.click(screen.getByRole("button", { name: /open table/i }));
  };

  it("starts once under StrictMode and again after the session expired", async () => {
    window.history.pushState({}, "", `/table/${TOKEN}`);
    localStorage.setItem("smartcafe_name", "Mona");
    getTableByToken.mockResolvedValue({ id: 2, number: 2 });
    startSession.mockResolvedValueOnce({ id: 9, sessionToken: "old" }).mockResolvedValue({ id: 10, sessionToken: "new" });
    getCart.mockResolvedValue([]);
    addToCart.mockRejectedValue(httpError(400, "session is not active"));

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );
    await waitFor(() => expect(stored()?.sessionToken).toBe("old"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add Latte" })).toBeEnabled());
    expect(startSession).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));
    expect(await screen.findByText(ENDED)).toBeInTheDocument();

    await rescan();
    await waitFor(() => expect(stored()?.sessionToken).toBe("new"));
    expect(startSession).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText(ENDED)).toBeNull());
  });
});

describe("ProductCard", () => {
  it("sends the trimmed note, then closes the input", () => {
    const onAddToCart = vi.fn();
    const item = { id: 1, name: "Latte", price: 100 };
    render(<ProductCard item={item} onAddToCart={onAddToCart} />);

    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    const input = screen.getByLabelText("Note for Latte");
    expect(input).toHaveAttribute("maxLength", "200");
    fireEvent.change(input, { target: { value: "  no sugar  " } });
    fireEvent.click(screen.getByRole("button", { name: "Add Latte" }));

    expect(onAddToCart).toHaveBeenCalledWith(item, "no sugar");
    expect(screen.queryByLabelText("Note for Latte")).toBeNull();
  });

  it("disables a sold out item and hides the note control", () => {
    render(<ProductCard item={{ id: 1, name: "Latte", price: 100, available: false }} onAddToCart={() => {}} />);
    expect(screen.getByText("Sold out")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Latte" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();
  });

  it("hides the note control when ordering is off", () => {
    render(<ProductCard item={{ id: 1, name: "Latte", price: 100 }} onAddToCart={null} />);
    expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();
    expect(screen.queryByText("Sold out")).toBeNull();
  });
});

describe("OrderPage", () => {
  const order = { id: 5, status: "PENDING", total: 224, paymentStatus: "UNPAID" };
  const items = [{ id: 1, quantity: 2, unitPrice: 100, note: "no sugar", menuItem: { name: "Latte" } }];
  const show = () =>
    render(
      <MemoryRouter initialEntries={["/order/5"]}>
        <Routes>
          <Route path="/order/:orderId" element={<OrderPage />} />
        </Routes>
      </MemoryRouter>
    );

  it("does not add service on top of order.total", async () => {
    getOrder.mockResolvedValue(order);
    getOrderItems.mockResolvedValue(items);
    payOrder.mockResolvedValue({ ...order, paymentStatus: "REQUESTED", paymentMethod: "CASH" });
    show();

    expect(await screen.findByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText("24 EGP")).toBeInTheDocument();
    expect(screen.getByText("224 EGP")).toBeInTheDocument();
    expect(screen.queryByText(/251/)).toBeNull();
    expect(screen.getByText("no sugar")).toBeInTheDocument();
    expect(getOrder).toHaveBeenCalledWith("5");
    expect(getOrders).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /pay 224 egp at the bar/i }));
    expect(await screen.findByText("Waiting for staff to confirm")).toBeInTheDocument();
  });

  it("explains a 403 and does not retry", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    getOrder.mockRejectedValue(httpError(403));
    show();
    expect(await screen.findByText(/belongs to another table session/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to menu/i })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it("shows not found on a 404", async () => {
    getOrder.mockRejectedValue(httpError(404));
    show();
    expect(await screen.findByText(/couldn't find order #5/)).toBeInTheDocument();
  });

  it("shows a cancelled notice without tracker or payment, and stops polling", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    getOrder.mockResolvedValue({ ...order, status: "CANCELLED" });
    getOrderItems.mockResolvedValue(items);
    show();
    expect(await screen.findByText("This order was cancelled. Please ask the staff.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Order progress" })).toBeNull();
    expect(screen.queryByRole("button", { name: /at the bar/i })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it("keeps polling a ready order until it is paid", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    getOrder.mockResolvedValueOnce({ ...order, status: "READY" });
    getOrder.mockResolvedValue({ ...order, status: "DELIVERED", paymentStatus: "PAID" });
    getOrderItems.mockResolvedValue(items);
    show();
    await screen.findByText("Subtotal");
    await act(() => vi.advanceTimersByTimeAsync(12000));
    expect(screen.getByText("Confirmed by staff")).toBeInTheDocument();
    expect(getOrder).toHaveBeenCalledTimes(2);
  });

  it("shows DELIVERED as the last step", () => {
    render(<OrderTracker status="DELIVERED" />);
    const steps = screen.getAllByRole("listitem");
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[0]).toHaveAttribute("data-state", "done");
  });
});

describe("dashboard payments and cancelling", () => {
  const base = { total: 100, createdAt: "2030-01-01T10:00:00", tableSession: { cafeTable: { id: 1, number: 1 } } };

  it("shows payment badges and hides actions that no longer apply", () => {
    render(
      <DashboardOrders
        orders={[
          { ...base, id: 1, status: "PENDING", paymentStatus: null },
          { ...base, id: 2, status: "PREPARING", paymentStatus: "REQUESTED", paymentMethod: "CASH" },
          { ...base, id: 3, status: "READY", paymentStatus: "PAID", paymentMethod: "CARD" },
          { ...base, id: 4, status: "DELIVERED", paymentStatus: "UNPAID" },
          { ...base, id: 5, status: "CANCELLED" },
        ]}
        onStatusChange={() => {}}
        onConfirmPayment={() => {}}
      />
    );
    expect(screen.getAllByText("Unpaid")).toHaveLength(3);
    expect(screen.getByText("Wants to pay · Cash")).toBeInTheDocument();
    expect(screen.getByText("Paid · Card")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Confirm payment" })).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "Cancel order" })).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("confirms a payment and cancels only after the confirm is accepted", () => {
    const onStatusChange = vi.fn();
    const onConfirmPayment = vi.fn();
    render(
      <DashboardOrders
        orders={[{ ...base, id: 7, status: "PENDING" }]}
        onStatusChange={onStatusChange}
        onConfirmPayment={onConfirmPayment}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(onConfirmPayment).toHaveBeenCalledWith(7);

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    expect(onStatusChange).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    expect(onStatusChange).toHaveBeenCalledWith(7, "CANCELLED");
  });

  it("shows item notes", async () => {
    getOrderItems.mockResolvedValue([{ id: 1, quantity: 1, note: "extra hot", menuItem: { name: "Latte" } }]);
    render(<DashboardOrders orders={[{ ...base, id: 7, status: "PENDING" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Show items" }));
    expect(await screen.findByText("extra hot")).toBeInTheDocument();
  });

  it("wires confirm payment and shows the backend error", async () => {
    getOrders.mockResolvedValue([{ ...base, id: 7, status: "PENDING" }]);
    getTables.mockResolvedValue([]);
    confirmPayment.mockRejectedValueOnce(httpError(400, "Order is cancelled"));
    confirmPayment.mockResolvedValue({ paymentStatus: "PAID", paymentMethod: "CASH" });
    updateOrderStatus.mockRejectedValue(httpError(400, "Paid orders cannot be cancelled"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    expect(await screen.findByText("Paid orders cannot be cancelled")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(await screen.findByText("Order is cancelled")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(await screen.findByText("Paid · Cash")).toBeInTheDocument();
    expect(confirmPayment).toHaveBeenCalledWith(7);
  });

  it("does not count finished or cancelled orders as open", () => {
    render(
      <DashboardTables
        tables={[{ id: 1, number: 1, seats: 2, status: "OCCUPIED" }]}
        orders={["PENDING", "READY", "DELIVERED", "CANCELLED"].map((status, id) => ({ ...base, id, status }))}
      />
    );
    expect(screen.getByText("1 open order")).toBeInTheDocument();
  });
});
