import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import App from "../App";
import { demoCafe } from "./cafeMock";
import { CAFE_CLOSED_EVENT } from "../services/api";
import { getCategories, getMenuItems } from "../services/menuService";
import { addToCart, getCart, updateCartItem } from "../services/cartService";
import { callTable, getBill, getCafe } from "../services/guestService";
import { createBooking } from "../services/bookingService";
import { getTableByToken, getTables, startSession } from "../services/tableService";
import { getOrder, payOrder } from "../services/orderService";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
vi.mock("../services/cartService", () => ({ getCart: vi.fn(), addToCart: vi.fn(), removeFromCart: vi.fn(), updateCartItem: vi.fn() }));
vi.mock("../services/guestService", () => ({ getCafe: vi.fn(), getBill: vi.fn(), callTable: vi.fn() }));
vi.mock("../services/orderService", () => ({ createOrder: vi.fn(), getOrder: vi.fn(), payOrder: vi.fn(), getOrders: vi.fn(), confirmPayment: vi.fn(), updateOrderStatus: vi.fn() }));
vi.mock("../services/tableService", () => ({ getTableByToken: vi.fn(), startSession: vi.fn(), getTables: vi.fn(), endSession: vi.fn() }));
vi.mock("../services/bookingService", async (original) => ({ ...(await original()), createBooking: vi.fn() }));

const httpError = (status, error) => Object.assign(new Error(String(status)), { response: { status, data: { error } } });

const latte = {
  id: 1,
  name: "Latte",
  nameAr: "لاتيه",
  price: 50,
  options: [
    { id: "s", name: "Size", nameAr: "الحجم", required: true, multiple: false, choices: [{ id: "sm", name: "Small", price: 0 }, { id: "lg", name: "Large", price: 10.5 }] },
    { id: "e", name: "Extras", required: false, multiple: true, choices: [{ id: "shot", name: "Extra shot", price: 15 }, { id: "oat", name: "Oat milk", price: 20 }] },
    { id: "m", name: "Milk temperature", required: true, multiple: true, choices: [{ id: "hot", name: "Hot", price: 0 }] },
  ],
};
const water = { id: 2, name: "Water", price: 10 };

const saveSession = (cafe = demoCafe) => {
  localStorage.setItem("smartcafe_session", JSON.stringify({ sessionId: 9, sessionToken: "t1", tableId: 2, tableNumber: 2, cafe }));
  localStorage.setItem("smartcafe_name", "Mona");
};

function open(path) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  getCafe.mockResolvedValue(demoCafe);
  getCategories.mockResolvedValue([]);
  getMenuItems.mockResolvedValue([latte, water]);
  getCart.mockResolvedValue([]);
  addToCart.mockResolvedValue({});
  updateCartItem.mockResolvedValue({});
  getTables.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.pushState({}, "", "/");
});

describe("cafe branding", () => {
  it("shows the cafe's name, colour and title, and credits the platform", async () => {
    saveSession();
    getCafe.mockResolvedValue({ ...demoCafe, accentColor: "#FFEE00" });
    const { container } = open("/menu");
    expect(await screen.findByRole("heading", { level: 1, name: "Demo Beans." })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Demo Beans"));
    const accent = container.firstChild.style.getPropertyValue("--color-coral");
    expect(accent).toMatch(/^#[0-9a-f]{6}$/);
    expect(accent.toLowerCase()).not.toBe("#ffee00");
    expect(screen.getByRole("link", { name: "Powered by Smart Cafe" })).toHaveAttribute("href", "/");
  });

  it("asks to scan when no cafe is known", async () => {
    getCafe.mockRejectedValue(httpError(404, "cafe not found"));
    getMenuItems.mockResolvedValue([]);
    open("/menu");
    expect(await screen.findByText("Scan the QR on your table to open the menu.")).toBeInTheDocument();
  });

  it("keeps /c/:slug read-only even with a table session", async () => {
    saveSession();
    open("/c/demo");
    expect(await screen.findByText("Water")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Water" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Call waiter" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();
    expect(getCart).not.toHaveBeenCalled();
  });
});

describe("options sheet", () => {
  it("prices the choices live, requires required groups and sends the choice ids", async () => {
    saveSession();
    open("/menu");
    const plus = await screen.findByRole("button", { name: "Add Latte" });
    plus.focus();
    fireEvent.click(plus);
    const sheet = screen.getByRole("dialog", { name: "Latte" });
    const add = () => within(sheet).getByRole("button", { name: /^Add ·/ });
    expect(within(sheet).getAllByText("Required")).toHaveLength(2);
    expect(within(sheet).getByLabelText("Small")).toBeChecked();
    expect(add()).toHaveTextContent("Add · 50 EGP");

    fireEvent.click(add());
    expect(within(sheet).getByRole("alert")).toHaveTextContent("Choose Milk temperature");
    expect(addToCart).not.toHaveBeenCalled();

    fireEvent.click(within(sheet).getByLabelText("Hot"));
    fireEvent.click(within(sheet).getByLabelText(/Large/));
    fireEvent.click(within(sheet).getByLabelText(/Extra shot/));
    fireEvent.click(within(sheet).getByLabelText(/Oat milk/));
    expect(add()).toHaveTextContent("Add · 95.5 EGP");
    fireEvent.click(within(sheet).getByRole("button", { name: "Increase quantity" }));
    expect(add()).toHaveTextContent("Add · 191 EGP");
    fireEvent.change(within(sheet).getByLabelText("Note"), { target: { value: " no sugar " } });
    await act(async () => fireEvent.click(add()));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(plus).toHaveFocus();
    expect(addToCart).toHaveBeenCalledWith({ menuItemId: 1, quantity: 2, note: "no sugar", addedBy: "Mona", choiceIds: ["lg", "shot", "oat", "hot"] });
  });

  it("closes on Escape, and an item without options is added with one tap", async () => {
    saveSession();
    open("/menu");
    fireEvent.click(await screen.findByRole("button", { name: "Add Latte" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add Water" })));
    expect(addToCart).toHaveBeenCalledWith({ menuItemId: 2, quantity: 1, note: "", addedBy: "Mona", choiceIds: [] });
  });

  it("shows the chosen options in the cart, uses the server's unit price and changes the quantity", async () => {
    saveSession();
    getCart.mockResolvedValue([{ id: 7, quantity: 2, addedBy: "Mona", unitPrice: 60.5, options: [{ name: "Large", price: 10.5 }], menuItem: latte }]);
    open("/menu");
    expect(await screen.findByText("Large")).toBeInTheDocument();
    expect(screen.getByText("Service 12%")).toBeInTheDocument();
    expect(screen.getByText("14.52 EGP")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "One more Latte" })));
    expect(updateCartItem).toHaveBeenCalledWith(7, 3);
  });
});

describe("table actions", () => {
  it("shows the sent state and re-enables after 60 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveSession();
    callTable.mockResolvedValue({});
    open("/menu");
    const button = await screen.findByRole("button", { name: "Call waiter" });
    await act(async () => fireEvent.click(button));
    expect(callTable).toHaveBeenCalledWith("WAITER");
    expect(screen.getByRole("button", { name: "Waiter called ✓" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ask for the bill" })).toBeEnabled();
    await act(() => vi.advanceTimersByTimeAsync(61000));
    expect(screen.getByRole("button", { name: "Call waiter" })).toBeEnabled();
  });

  it("reports a 429 and stays enabled", async () => {
    saveSession();
    callTable.mockRejectedValue(httpError(429, "too many requests"));
    open("/menu");
    const button = await screen.findByRole("button", { name: "Ask for the bill" });
    await act(async () => fireEvent.click(button));
    expect(screen.getByRole("alert")).toHaveTextContent("Too many requests.");
    expect(screen.getByRole("button", { name: "Ask for the bill" })).toBeEnabled();
  });
});

describe("closed cafe", () => {
  const banner = "This place isn't taking online orders right now. Please ask the staff.";

  it("shows the banner and keeps the menu readable but not orderable", async () => {
    saveSession({ ...demoCafe, active: false });
    getCafe.mockResolvedValue({ ...demoCafe, active: false });
    open("/menu");
    expect(await screen.findByText("Water")).toBeInTheDocument();
    expect(screen.getByText(banner)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Water" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Call waiter" })).toBeDisabled();
  });

  it("reacts to a 423 from any guest write", async () => {
    saveSession();
    open("/menu");
    await screen.findByText("Water");
    expect(screen.queryByText(banner)).toBeNull();
    act(() => {
      window.dispatchEvent(new Event(CAFE_CLOSED_EVENT));
    });
    expect(screen.getByText(banner)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Water" })).toBeDisabled();
  });

  it("opens the cafe's read-only menu when scanning answers 423 and the table names its cafe", async () => {
    getCafe.mockResolvedValue({ ...demoCafe, active: false });
    getTableByToken.mockResolvedValue({ id: 2, number: 2, cafeSlug: "demo" });
    startSession.mockRejectedValue(httpError(423, "cafe is not accepting orders"));
    open("/table/tok-12345678");
    expect(await screen.findByText("Water")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/c/demo");
    expect(await screen.findByText(banner)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Water" })).toBeNull();
    expect(localStorage.getItem("smartcafe_cafe_slug")).toBe("demo");
    expect(localStorage.getItem("smartcafe_session")).toBeNull();
  });
});

describe("bill", () => {
  const line = (id, addedBy, unitPrice, name) => ({ id, name, quantity: 1, unitPrice, addedBy, options: [] });
  const bill = {
    tableNumber: 2,
    orders: [{ id: 31, number: 4, items: [line(1, "منى", 76, "Latte"), line(2, "Ali", 50, "Mocha")] }],
    subtotal: 126,
    service: 15.12,
    total: 141.12,
    paid: 41.12,
    due: 100,
    people: [
      { name: "منى", subtotal: 76, service: 9.12, total: 85.12 },
      { name: "Ali", subtotal: 50, service: 6, total: 56 },
    ],
  };

  it("splits by person with expandable lines and totals, and copies one amount", async () => {
    saveSession();
    getBill.mockResolvedValue(bill);
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    open("/bill");

    expect(await screen.findByText("منى's bill: 85.12 EGP")).toBeInTheDocument();
    expect(screen.getByText("Ali's bill: 56 EGP")).toBeInTheDocument();
    expect(screen.getByText("141.12 EGP")).toBeInTheDocument();
    expect(screen.getByText("41.12 EGP")).toBeInTheDocument();
    expect(screen.getByText("100 EGP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Order #4" })).toHaveAttribute("href", "/order/31");

    expect(screen.queryByText("Latte")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Show items" })[0]);
    expect(screen.getByText("Latte")).toBeInTheDocument();
    expect(screen.queryByText("Mocha")).toBeNull();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share منى's amount" })));
    expect(writeText).toHaveBeenCalledWith("منى's bill: 85.12 EGP");
    expect(screen.getByText("Copied")).toBeInTheDocument();
  });

  it.each([
    ["en", "Guest's bill: 50 EGP"],
    ["ar", "حساب ضيف: 50 ج.م"],
  ])("calls a person without a name a guest (%s)", async (lang, text) => {
    localStorage.setItem("smartcafe_lang", lang);
    saveSession();
    getBill.mockResolvedValue({
      ...bill,
      orders: [{ id: 31, number: 4, items: [line(1, null, 50, "Latte")] }],
      people: [{ name: "", subtotal: 50, service: 0, total: 50 }],
    });
    open("/bill");
    expect(await screen.findByText(text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Show items|اعرض الأصناف/ }));
    expect(screen.getByText("Latte")).toBeInTheDocument();
  });

  it("uses the share sheet when the browser has one", async () => {
    saveSession();
    getBill.mockResolvedValue(bill);
    const share = vi.fn().mockResolvedValue();
    vi.stubGlobal("navigator", { share });
    open("/bill");
    const button = await screen.findByRole("button", { name: "Share Ali's amount" });
    await act(async () => fireEvent.click(button));
    expect(share).toHaveBeenCalledWith({ text: "Ali's bill: 56 EGP" });
  });

  it("asks to scan without a session", () => {
    open("/bill");
    expect(screen.getByText("Scan your table QR to see the bill.")).toBeInTheDocument();
    expect(getBill).not.toHaveBeenCalled();
  });
});

describe("InstaPay", () => {
  const order = { id: 5, number: 1, status: "PENDING", paymentStatus: "UNPAID", subtotal: 10, serviceAmount: 0, total: 10, items: [] };

  it("is offered only when the cafe has a handle, which can be copied", async () => {
    saveSession();
    getOrder.mockResolvedValue(order);
    getCafe.mockResolvedValue({ ...demoCafe, instapayHandle: "beans@instapay" });
    payOrder.mockResolvedValue({ paymentStatus: "REQUESTED", paymentMethod: "INSTAPAY" });
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    open("/order/5");

    fireEvent.click(await screen.findByLabelText("InstaPay"));
    expect(screen.getByText("beans@instapay")).toBeInTheDocument();
    expect(screen.getByText("Staff will confirm after your transfer.")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy" })));
    expect(writeText).toHaveBeenCalledWith("beans@instapay");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "I'm transferring 10 EGP" })));
    expect(payOrder).toHaveBeenCalledWith(5, "INSTAPAY");
  });

  it("is hidden without a handle", async () => {
    saveSession();
    getOrder.mockResolvedValue(order);
    open("/order/5");
    expect(await screen.findByLabelText("Card")).toBeInTheDocument();
    expect(screen.queryByLabelText("InstaPay")).toBeNull();
  });
});

describe("booking", () => {
  const fill = async () => {
    fireEvent.change(await screen.findByLabelText("Your name"), { target: { value: "Mona Ali" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "01012345678" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2099-01-02" } });
    fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "18:00" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Book table" })));
  };

  it.each([
    ["a network error", new Error("Network Error")],
    ["a 404", httpError(404)],
    ["a 500", httpError(500, "something went wrong")],
  ])("never shows success after %s", async (_, error) => {
    createBooking.mockRejectedValue(error);
    open("/c/demo/booking");
    await fill();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/Table booked/)).toBeNull();
    expect(screen.getByText("No bookings yet.")).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("Mona Ali");
  });

  it("shows success when the server saved it", async () => {
    createBooking.mockResolvedValue({ id: 3, customerName: "Mona Ali", bookingDate: "2099-01-02", startTime: "18:00", endTime: "19:30", partySize: 2, status: "CONFIRMED" });
    open("/c/demo/booking");
    await fill();
    expect(screen.getByText("Table booked! We'll see you soon.")).toBeInTheDocument();
  });

  it("shows the disabled message, and dd/mm/yyyy in Arabic", async () => {
    getCafe.mockResolvedValue({ ...demoCafe, bookingEnabled: false });
    const first = open("/c/demo/booking");
    expect(await screen.findByText("Online booking is off. Please call the place.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Book table" })).toBeNull();
    first.unmount();

    localStorage.setItem("smartcafe_lang", "ar");
    getCafe.mockResolvedValue(demoCafe);
    open("/c/demo/booking");
    fireEvent.change(await screen.findByLabelText("التاريخ"), { target: { value: "2099-01-02" } });
    expect(screen.getByText("02/01/2099")).toBeInTheDocument();
  });
});

describe("booking list in Arabic", () => {
  it("keeps times and phones left to right and writes dd/mm/yyyy", async () => {
    localStorage.setItem("smartcafe_lang", "ar");
    localStorage.setItem(
      "smartcafe_bookings",
      JSON.stringify([{ id: 1, cafeSlug: "demo", customerName: "سارة", phone: "01012345678", bookingDate: "2030-01-02", startTime: "10:00", endTime: "11:00", partySize: 2, status: "CONFIRMED" }])
    );
    open("/c/demo/booking");
    expect(await screen.findByText("مؤكد")).toBeInTheDocument();
    for (const text of ["02/01/2030", "10:00–11:00", "01012345678"]) {
      expect(screen.getByText(text)).toHaveAttribute("dir", "ltr");
    }
  });
});

describe("malformed cafe address", () => {
  it("does not break the app", async () => {
    getCafe.mockRejectedValue(httpError(404, "cafe not found"));
    getMenuItems.mockResolvedValue([]);
    open("/c/%E0");
    expect(await screen.findByRole("link", { name: "Powered by Smart Cafe" })).toBeInTheDocument();
  });
});

describe("items without a photo", () => {
  const plain = { id: 3, name: "Sahlab", nameAr: "سحلب", price: 30 };

  it("shows a decorative placeholder in the card, cart and hero, and photos only where they exist", async () => {
    saveSession();
    getMenuItems.mockResolvedValue([plain, water, { id: 4, name: "Cappuccino", price: 40 }]);
    getCart.mockResolvedValue([{ id: 7, quantity: 1, addedBy: "Mona", unitPrice: 30, options: [], menuItem: plain }]);
    const { container } = open("/menu");
    await screen.findByRole("button", { name: "Add Sahlab" });
    expect(screen.queryByRole("img", { name: "Sahlab" })).toBeNull();
    expect(screen.getByRole("img", { name: "Cappuccino" })).toBeInTheDocument();
    const placeholders = screen.getAllByTestId("drink-placeholder");
    // Sahlab and Water cards plus the Sahlab cart line.
    expect(placeholders).toHaveLength(3);
    for (const placeholder of placeholders) expect(placeholder).toHaveAttribute("aria-hidden", "true");
    // The first two items have no photo, so the hero has no pictures.
    expect(screen.queryByRole("img", { name: /Featured/ })).toBeNull();
    expect([...container.querySelectorAll("img")].every((img) => img.getAttribute("src"))).toBe(true);
  });

  it("does the same on the order page", async () => {
    saveSession();
    getOrder.mockResolvedValue({ id: 5, number: 1, status: "PENDING", paymentStatus: "UNPAID", subtotal: 30, serviceAmount: 0, total: 30, items: [{ id: 1, name: "Sahlab", quantity: 1, unitPrice: 30, options: [] }] });
    open("/order/5");
    expect(await screen.findByTestId("drink-placeholder")).toBeInTheDocument();
  });
});

describe("site layout", () => {
  it("shows no marketing links on staff and platform pages", () => {
    localStorage.setItem("smartcafe_token", `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.s`);
    localStorage.setItem("smartcafe_role", "SUPER_ADMIN");
    saveSession();
    for (const path of ["/super", "/dashboard"]) {
      const view = open(path);
      expect(screen.getByRole("button", { name: "عربي" })).toBeInTheDocument();
      for (const name of ["Sign in", "Sign up", "Privacy", "Terms", "Back to your table menu"]) {
        expect(screen.queryByRole("link", { name })).toBeNull();
      }
      view.unmount();
    }
  });

  it("offers the way back to the table menu when a session exists", async () => {
    saveSession();
    open("/");
    expect(await screen.findByRole("link", { name: "Back to your table menu" })).toHaveAttribute("href", "/menu");
    expect(screen.queryByText("Table 2")).toBeNull();
  });
});
