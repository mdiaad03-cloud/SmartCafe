import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import App from "../App";
import { latinText } from "./latin";
import { getCategories, getMenuItems } from "../services/menuService";
import { getCart, addToCart } from "../services/cartService";
import { getOrder, getOrderItems, getOrders } from "../services/orderService";
import { getTableQrCodes, getTables } from "../services/tableService";
import { getBookings } from "../services/bookingService";

vi.mock("../services/menuService", () => ({ getCategories: vi.fn(), getMenuItems: vi.fn() }));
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

function loginAsAdmin() {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  localStorage.setItem("smartcafe_token", `header.${payload}.signature`);
  localStorage.setItem("smartcafe_role", "ADMIN");
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem("smartcafe_lang");
  getCategories.mockResolvedValue([{ id: 1, name: "Drinks", nameAr: "مشروبات" }]);
  getMenuItems.mockResolvedValue([latte, soldOut]);
  getCart.mockResolvedValue([{ id: 1, quantity: 2, addedBy: "منى", note: "من غير سكر", menuItem: latte }]);
  getTables.mockResolvedValue([table]);
});

describe("Arabic screens", () => {
  it("menu: Arabic names, search in both languages, notes, cart and scanner", async () => {
    localStorage.setItem("smartcafe_session", JSON.stringify({ sessionId: 9, tableId: 2, tableNumber: 2, sessionToken: "s" }));
    localStorage.setItem("smartcafe_name", "منى");
    addToCart.mockRejectedValue(Object.assign(new Error("400"), { response: { status: 400, data: { error: "Latte is sold out" } } }));
    open("/");

    expect(await screen.findByText("عدد المشاركين: 1 · السلة بتتحدّث لوحدها")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "أضف ملاحظة" }));
    expect(screen.getByLabelText("ملاحظة على لاتيه")).not.toHaveAttribute("dir");
    fireEvent.click(screen.getByRole("button", { name: "أضف لاتيه" }));
    expect(await screen.findByText("لاتيه خلص.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "شوف السلة ←" }));
    fireEvent.click(screen.getByRole("button", { name: "امسح QR" }));
    expect(await screen.findByRole("dialog", { name: "امسح كود الترابيزة" })).toBeInTheDocument();
    await screen.findByRole("alert");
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
    getOrder.mockResolvedValue({ id: 5, status: "PENDING", total: 224, tableSession: { cafeTable: table } });
    getOrderItems.mockResolvedValue([{ id: 1, quantity: 2, unitPrice: 100, note: "من غير سكر", menuItem: latte }]);
    open("/order/5");

    expect(await screen.findByRole("heading", { name: "طلب رقم 5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ادفع 224 ج.م عند البار" })).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });

  it("dashboard: orders, confirm text, tables and bookings", async () => {
    loginAsAdmin();
    getOrders.mockResolvedValue([
      { id: 7, status: "PENDING", total: 100, createdAt: "2030-01-01T10:00:00", paymentStatus: "REQUESTED", paymentMethod: "CASH", tableSession: { cafeTable: table } },
      { id: 8, status: "DELIVERED", total: 50, createdAt: "2030-01-01T10:00:00", paymentStatus: "PAID", paymentMethod: "CARD" },
    ]);
    getOrderItems.mockResolvedValue([{ id: 1, quantity: 1, note: "سخن", menuItem: latte }]);
    getBookings.mockResolvedValue([
      { id: 1, customerName: "سارة", phone: "01012345678", bookingDate: "2030-01-02", startTime: "10:00", endTime: "11:00", partySize: 2, status: "CONFIRMED", cafeTable: table },
    ]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/dashboard");

    expect(await screen.findByText("عايز يدفع · كاش")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "المنيو والأسعار" })).toHaveAttribute("href", "/dashboard/menu");
    fireEvent.click(screen.getAllByRole("button", { name: "اعرض الأصناف" })[0]);
    expect(await screen.findByText("سخن")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "الغي الطلب" }));
    expect(confirm).toHaveBeenCalledWith("تلغي طلب رقم 7؟");
    expect(latinText()).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: "الترابيزات" }));
    expect(screen.getByText("طلبات مفتوحة: 1")).toBeInTheDocument();
    expect(latinText()).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: "الحجوزات" }));
    expect(await screen.findByText("مؤكد")).toBeInTheDocument();
    expect(screen.getByText("10:00–11:00")).toHaveAttribute("dir", "ltr");
    expect(screen.getByText("01012345678")).toHaveAttribute("dir", "ltr");
    expect(latinText()).toEqual([]);
    confirm.mockRestore();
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
    ["/admin/login", "دخول الإدارة"],
    ["/nope", "الصفحة مش موجودة"],
  ])("%s", async (path, heading) => {
    open(path);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });

  it("QR codes page", async () => {
    loginAsAdmin();
    getTableQrCodes.mockResolvedValue([{ ...table, qrToken: "tok-12345678" }]);
    open("/dashboard/qr");
    expect(await screen.findByText("كراسي: 4 · امسح واطلب")).toBeInTheDocument();
    expect(latinText()).toEqual([]);
  });
});
