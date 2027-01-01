import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import App from "../App";
import { latinText } from "./latin";
import { demoCafe } from "./cafeMock";
import { getCategories, getMenuItems } from "../services/menuService";
import { getCart, addToCart } from "../services/cartService";
import { getOrder } from "../services/orderService";
import { getTables } from "../services/tableService";
import { getCafe } from "../services/guestService";
import { getBookings } from "../services/bookingService";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
vi.mock("../services/cartService", () => ({ getCart: vi.fn(), addToCart: vi.fn(), removeFromCart: vi.fn(), updateCartItem: vi.fn() }));
vi.mock("../services/guestService", () => ({ getCafe: vi.fn().mockResolvedValue(null), getBill: vi.fn(), callTable: vi.fn() }));
vi.mock("../services/orderService", () => ({
  getOrder: vi.fn(),
  getOrders: vi.fn(),
  payOrder: vi.fn(),
  confirmPayment: vi.fn(),
  updateOrderStatus: vi.fn(),
  createOrder: vi.fn(),
}));
vi.mock("../services/tableService", () => ({
  getTables: vi.fn(),
  getTableQrCodes: vi.fn(),
  getTableByToken: vi.fn(),
  startSession: vi.fn(),
  endSession: vi.fn(),
}));
vi.mock("../services/bookingService", async (original) => ({ ...(await original()), getBookings: vi.fn() }));

const latte = { id: 1, name: "Latte", nameAr: "لاتيه", price: 100, category: { id: 1, name: "Drinks" } };
const soldOut = { id: 2, name: "Mocha", nameAr: "موكا", price: 90, available: false, category: { id: 1, name: "Drinks" } };
const table = { id: 2, number: 2, seats: 4, status: "OCCUPIED" };

function open(path) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem("smartcafe_lang");
  getCategories.mockResolvedValue([{ id: 1, name: "Drinks", nameAr: "مشروبات" }]);
  getMenuItems.mockResolvedValue([latte, soldOut]);
  getCart.mockResolvedValue([{ id: 1, quantity: 2, addedBy: "منى", note: "من غير سكر", menuItem: latte }]);
  getTables.mockResolvedValue([table]);
  getCafe.mockResolvedValue(null);
});

describe("Arabic screens", () => {
  it("menu: Arabic names, search in both languages, notes, cart and scanner", async () => {
    localStorage.setItem("smartcafe_session", JSON.stringify({ sessionId: 9, tableId: 2, tableNumber: 2, sessionToken: "s", cafe: { ...demoCafe, name: "كافيه", nameAr: "بن البلد" } }));
    localStorage.setItem("smartcafe_name", "منى");
    addToCart.mockRejectedValue(Object.assign(new Error("400"), { response: { status: 400, data: { error: "Latte is sold out" } } }));
    open("/menu");

    expect(await screen.findByText("عدد المشاركين: 1 · السلة بتتحدّث لوحدها")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "أضف ملاحظة" }));
    expect(screen.getByLabelText("ملاحظة على لاتيه")).not.toHaveAttribute("dir");
    fireEvent.click(screen.getByRole("button", { name: "أضف لاتيه" }));
    expect(await screen.findByText("لاتيه خلص.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "شوف السلة ←" }));
    fireEvent.click(screen.getByRole("button", { name: "امسح QR" }));
    expect(await screen.findByRole("dialog", { name: "امسح كود الترابيزة" })).toBeInTheDocument();
    await screen.findByText(/الكاميرا مش متاحة/);
    expect(latinText()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "اقفل الماسح" }));

    const search = screen.getByRole("searchbox");
    for (const query of ["latte", "لاتيه"]) {
      fireEvent.change(search, { target: { value: query } });
      expect(screen.getByRole("button", { name: "أضف لاتيه" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "أضف موكا" })).toBeNull();
    }
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "مشروبات" }));
    expect(screen.getByRole("button", { name: "أضف موكا" })).toBeDisabled();
  });

  it("order page", async () => {
    getOrder.mockResolvedValue({
      id: 50, number: 5, status: "PENDING", subtotal: 200, serviceAmount: 24, total: 224, tableNumber: 2,
      items: [{ id: 1, name: "Latte", nameAr: "لاتيه", quantity: 2, unitPrice: 100, note: "من غير سكر", options: [{ name: "Large", nameAr: "كبير" }] }],
    });
    open("/order/50");

    expect(await screen.findByRole("heading", { name: "طلب رقم 5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ادفع 224 ج.م عند البار" })).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });

  it("booking form with validation errors", async () => {
    getBookings.mockResolvedValue([]);
    open("/booking");

    expect(await screen.findByText("مفيش حجوزات لسه.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("اختار الترابيزة")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "أكّد الحجز" }));

    expect(screen.getByText("اكتب اسمك.")).toBeInTheDocument();
    expect(screen.getByText("اختار ترابيزة.")).toBeInTheDocument();
    expect(screen.getByLabelText("رقم الموبايل")).toHaveAttribute("dir", "ltr");
    expect(screen.getByLabelText("اسمك")).not.toHaveAttribute("dir");
    expect(latinText()).toEqual([]);
  });

  it.each([
    ["/nope", "الصفحة مش موجودة"],
  ])("%s", async (path, heading) => {
    open(path);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });

});
