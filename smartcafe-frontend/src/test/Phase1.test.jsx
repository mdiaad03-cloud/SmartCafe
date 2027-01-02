import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import App from "../App";
import OrderPage from "../pages/OrderPage";
import OrderTracker from "../components/OrderTracker/OrderTracker";
import ProductCard from "../components/ProductCard/ProductCard";
import { getCategories, getMenuItems } from "../services/menuService";
import { getTableByToken, startSession } from "../services/tableService";
import { addToCart, getCart } from "../services/cartService";
import { demoCafe } from "./cafeMock";
import { getCafe } from "../services/guestService";
import { createOrder, getOrder, getOrders, payOrder } from "../services/orderService";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
vi.mock("../services/tableService", () => ({
  getTableByToken: vi.fn(),
  startSession: vi.fn(),
  getTables: vi.fn(),
  endSession: vi.fn(),
}));
vi.mock("../services/cartService", () => ({ getCart: vi.fn(), addToCart: vi.fn(), removeFromCart: vi.fn(), updateCartItem: vi.fn() }));
vi.mock("../services/guestService", () => ({ getCafe: vi.fn(), getBill: vi.fn(), callTable: vi.fn() }));
vi.mock("../services/orderService", () => ({
  getOrder: vi.fn(),
  getOrders: vi.fn(),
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
    JSON.stringify({ sessionId: 9, tableId: 2, tableNumber: 2, sessionToken: "secret", cafe: demoCafe, ...extra })
  );
const cartLine = { id: 1, quantity: 2, addedBy: "Mona", menuItem: { id: 1, name: "Latte", price: 100 } };

beforeEach(() => {
  vi.resetAllMocks();
  getCafe.mockResolvedValue(demoCafe);
  getCategories.mockResolvedValue([]);
  getMenuItems.mockResolvedValue([{ id: 1, name: "Latte", price: 100 }]);
  window.history.pushState({}, "", "/menu");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("table session", () => {
  it("saves the session token before loading the cart", async () => {
    window.history.pushState({}, "", "/table/tok-12345678");
    getTableByToken.mockResolvedValue({ id: 2, number: 2 });
    startSession.mockResolvedValue({ id: 9, sessionToken: "secret", cafe: demoCafe });
    let tokenAtCartLoad;
    getCart.mockImplementation(async () => {
      tokenAtCartLoad = stored()?.sessionToken;
      return [];
    });

    render(<App />);

    await waitFor(() => expect(getCart).toHaveBeenCalled());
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
    expect(addToCart).toHaveBeenCalledWith({ menuItemId: 1, quantity: 1, note: "no sugar", addedBy: "Mona", choiceIds: [] });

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

  it("clears the session when createOrder answers 400 session is not active", async () => {
    createOrder.mockRejectedValue(httpError(400, "session is not active"));
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /send order to the bar/i }));
    await expectCleared();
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
  const items = [{ id: 1, name: "Latte", quantity: 2, unitPrice: 100, note: "no sugar", options: [{ name: "Large", price: 10 }] }];
  const order = { id: 5, number: 3, status: "PENDING", subtotal: 200, serviceAmount: 24, total: 224, paymentStatus: "UNPAID", items };
  const show = () =>
    render(
      <MemoryRouter initialEntries={["/order/5"]}>
        <Routes>
          <Route path="/order/:orderId" element={<OrderPage />} />
        </Routes>
      </MemoryRouter>
    );

  it("shows the server's numbers, the daily number and the options", async () => {
    getOrder.mockResolvedValue(order);
    payOrder.mockResolvedValue({ ...order, paymentStatus: "REQUESTED", paymentMethod: "CASH" });
    show();

    expect(await screen.findByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText("24 EGP")).toBeInTheDocument();
    expect(screen.getByText("224 EGP")).toBeInTheDocument();
    expect(screen.queryByText(/251/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Order #3" })).toBeInTheDocument();
    expect(screen.getByText("Large")).toBeInTheDocument();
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
