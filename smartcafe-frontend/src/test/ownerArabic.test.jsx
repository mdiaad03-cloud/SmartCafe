import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import App from "../App";
import ownerAr from "../i18n/owner.ar";
import ownerEn from "../i18n/owner.en";
import { latinText } from "./latin";
import { getOrders } from "../services/orderService";
import { getServiceRequests } from "../services/serviceRequestService";
import { getSettings, getCafe } from "../services/settingsService";
import { getSummary } from "../services/reportService";
import { getStaff } from "../services/staffService";
import { getMenuItems, getCategories } from "../services/menuService";
import { getTables, getTableQrCodes, getTableCodes } from "../services/tableService";
import { getActivity, getCafes, getOverview, getPayments, getSupportEntries } from "../services/adminService";

vi.mock("../services/orderService", () => ({ getOrders: vi.fn(), updateOrderStatus: vi.fn(), confirmPayment: vi.fn() }));
vi.mock("../services/serviceRequestService", () => ({ getServiceRequests: vi.fn(), finishServiceRequest: vi.fn() }));
vi.mock("../services/settingsService", () => ({ getSettings: vi.fn(), saveSettings: vi.fn(), getCafe: vi.fn() }));
vi.mock("../services/reportService", () => ({ getSummary: vi.fn(), getOrdersCsv: vi.fn() }));
vi.mock("../services/staffService", () => ({ getStaff: vi.fn(), createStaff: vi.fn(), updateStaff: vi.fn() }));
vi.mock("../services/menuService", () => ({ getMenuItems: vi.fn(), getCategories: vi.fn() }));
vi.mock("../services/tableService", () => ({ getTables: vi.fn(), getTableQrCodes: vi.fn(), getTableCodes: vi.fn() }));
vi.mock("../services/adminService", () => ({ getActivity: vi.fn(), getCafes: vi.fn(), getOverview: vi.fn(), getPayments: vi.fn(), getSupportEntries: vi.fn() }));
vi.mock("../services/guestService", () => ({ getCafe: vi.fn().mockResolvedValue(null), getBill: vi.fn(), callTable: vi.fn() }));
vi.mock("../services/authService", async (original) => ({ ...(await original()), fetchMe: vi.fn().mockResolvedValue({}) }));

// Names the API would send; Latin ones here would be the cafe's own data.
const cafe = { slug: "demo", name: "ديمو", nameAr: "ديمو", phone: "01000000000" };
const table = { id: 1, number: 1, seats: 4, status: "OCCUPIED", qrToken: "tok-12345678" };

const signIn = (role) => {
  localStorage.setItem("smartcafe_token", `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.s`);
  localStorage.setItem("smartcafe_role", role);
};
const open = (path) => {
  window.history.pushState({}, "", path);
  return render(<App />);
};
// The English instruction on a printed table card is intentional.
const leftovers = () => {
  const copy = document.body.cloneNode(true);
  copy.querySelectorAll('[lang="en"]:not(button), style, [dir="ltr"] a, a[dir="ltr"]').forEach((n) => n.remove());
  return latinText(copy);
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem("smartcafe_lang");
  signIn("ADMIN");
  getOrders.mockResolvedValue([
    { id: 1, number: 1, status: "PENDING", paymentStatus: "REQUESTED", paymentMethod: "INSTAPAY", total: 10, createdAt: "2027-01-01T10:00:00", tableNumber: 1, items: [{ id: 1, name: "Latte", nameAr: "لاتيه", quantity: 1, unitPrice: 10, options: [] }] },
  ]);
  getServiceRequests.mockResolvedValue([{ id: 1, type: "WAITER", tableNumber: 1, createdAt: "2027-01-01T10:00:00" }]);
  getCafe.mockResolvedValue(cafe);
  getMenuItems.mockResolvedValue([]);
  getCategories.mockResolvedValue([]);
  getTables.mockResolvedValue([table]);
  getTableCodes.mockResolvedValue([{ tableId: 1, code: "4829" }]);
  getTableQrCodes.mockResolvedValue([table]);
  getStaff.mockResolvedValue([{ id: 2, name: "سلمى", email: "", role: "BARISTA", active: true }]);
  getSettings.mockResolvedValue({ ...cafe, slug: "", serviceRate: 0.12, bookingEnabled: true });
  getSummary.mockResolvedValue({ from: "2027-01-01", to: "2027-01-01", revenue: 1, ordersCount: 1, averageOrder: 1, unpaidTotal: 0, serviceTotal: 0, cancelledCount: 0, cancelledTotal: 0, byMethod: [{ method: "CASH", total: 1, count: 1 }], byDay: [], byHour: [{ hour: 9, count: 1 }], topItems: [], cancellations: [], previous: { revenue: 0, ordersCount: 0 } });
  getOverview.mockResolvedValue({ cafes: 0, paying: 0, trials: 0, expired: 0, suspended: 0, mrr: 0, revenueThisMonth: 0, signupsThisMonth: 0 });
  getCafes.mockResolvedValue([]);
});

describe("owner dictionaries", () => {
  it("have the same keys, all under own.", () => {
    expect(Object.keys(ownerAr)).toEqual(Object.keys(ownerEn));
    expect(Object.keys(ownerEn).every((key) => key.startsWith("own."))).toBe(true);
  });
});

describe("Arabic owner screens show no Latin text or missing keys", () => {
  it.each([
    ["/dashboard", "ترابيزة 1 بتنادي الويتر"],
    ["/dashboard/tables", "مشغول 1 من 1"],
    ["/dashboard/menu", "مفيش أقسام لسه. أضف قسم الأول."],
    ["/dashboard/reports", "متوسط الطلب"],
    ["/dashboard/staff", "سلمى"],
    ["/dashboard/qr", "امسح الكود بالكاميرا واطلب من مكانك"],
    ["/dashboard/settings", "بيانات المكان"],
  ])("%s", async (path, text) => {
    open(path);
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
    expect(leftovers().filter((s) => !/CSV/.test(s))).toEqual([]);
  });

  it("/super", async () => {
    signIn("SUPER_ADMIN");
    open("/super");
    expect(await screen.findByText(/مفيش كافيهات لسه/)).toBeInTheDocument();
    expect(screen.getByText("أهلًا بيك")).toBeInTheDocument();
    expect(leftovers()).toEqual([]);
  });

  it("/super with cafes, the add dialog and a cafe's page", async () => {
    signIn("SUPER_ADMIN");
    localStorage.setItem("smartcafe_user_name", "محمد");
    const platformCafe = { ...cafe, id: 5, name: "Mona", nameAr: "كافيه منى", ownerName: "منى", status: "ACTIVE", plan: "PRO", trial: true, active: true, paidUntil: "2027-01-04", daysLeft: 2, createdAt: "2026-12-01T10:00:00" };
    getCafes.mockResolvedValue([platformCafe, { ...platformCafe, id: 1, nameAr: "سمارت كافيه" }]);
    getPayments.mockResolvedValue([{ id: 1, months: 1, amount: 599, method: "CASH", createdAt: "2026-12-01T10:00:00" }]);
    getSupportEntries.mockResolvedValue([{ id: 1, email: "me@x.co", createdAt: "2027-01-02T10:00:00" }]);
    getActivity.mockResolvedValue({ today: { date: "2027-01-02", revenue: 50, orders: 1 }, unpaidToday: 0, cancelledToday: 0, days: [{ date: "2027-01-02", revenue: 50, orders: 1 }], topItems: [{ name: "Latte", nameAr: "لاتيه", quantity: 3 }] });
    open("/super");
    expect(await screen.findByRole("heading", { name: "محتاج متابعة" })).toBeInTheDocument();
    expect(screen.getByText("أهلًا، محمد")).toBeInTheDocument();
    expect(leftovers()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "أضف كافيه" }));
    expect(screen.getByText("الكافيه بيبدأ بتجربة 14 يوم.")).toBeInTheDocument();
    expect(leftovers()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "رجوع" }));
    fireEvent.click(screen.getByRole("link", { name: "تابع الكافيه: كافيه منى" }));
    expect(await screen.findByText("لاتيه")).toBeInTheDocument();
    expect(await screen.findByText("1 شهر · كاش")).toBeInTheDocument();
    expect(leftovers()).toEqual([]);
  });

  it.each([
    ["/", "زباينك يطلبوا من"],
    ["/login", "دخول المكان"],
    ["/signup", "سجّل مكانك"],
    ["/privacy", "سياسة الخصوصية"],
    ["/terms", "شروط الاستخدام"],
  ])("public %s", async (path, heading) => {
    localStorage.removeItem("smartcafe_token");
    open(path);
    expect(await screen.findByRole("heading", { level: 1, name: new RegExp(heading) })).toBeInTheDocument();
    // Terms of the trade that stay Latin on purpose.
    expect(leftovers().filter((s) => !/Excel|CSV|hashed/.test(s))).toEqual([]);
  });

  it("the old admin login goes to /login", async () => {
    localStorage.removeItem("smartcafe_token");
    open("/admin/login");
    expect(await screen.findByRole("heading", { name: "دخول المكان" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });

  it("the landing page sells the trial and the demo menu, in both languages", async () => {
    localStorage.removeItem("smartcafe_token");
    open("/");
    expect(await screen.findByRole("link", { name: "شوف منيو تجريبي" })).toHaveAttribute("href", "/c/demo");
    for (const link of screen.getAllByRole("link", { name: "جرّب 14 يوم مجانًا" })) {
      expect(link).toHaveAttribute("href", "/signup");
    }
    expect(screen.getByText("من غير عمولة على الطلبات.")).toBeInTheDocument();
    expect(screen.getByText("299")).toBeInTheDocument();
    expect(screen.getByText("599")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your guests order from the table.");
  });
});
