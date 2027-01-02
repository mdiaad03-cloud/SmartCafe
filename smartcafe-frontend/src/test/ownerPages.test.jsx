import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import ReportsPage from "../pages/ReportsPage";
import StaffPage from "../pages/StaffPage";
import SettingsPage from "../pages/SettingsPage";
import StaffBookingsPage from "../pages/StaffBookingsPage";
import { change, daySeries, hourSeries, presetRange, summaryText, validRange } from "../components/Dashboard/reportData";
import { businessDate, waNumber } from "../components/Dashboard/format";
import { getOrdersCsv, getSummary } from "../services/reportService";
import { createStaff, getStaff, updateStaff } from "../services/staffService";
import { getSettings, saveSettings } from "../services/settingsService";
import { cancelBooking, getBookings } from "../services/bookingService";

vi.mock("../services/reportService", () => ({ getSummary: vi.fn(), getOrdersCsv: vi.fn() }));
vi.mock("../services/staffService", () => ({ getStaff: vi.fn(), createStaff: vi.fn(), updateStaff: vi.fn() }));
vi.mock("../services/settingsService", () => ({ getSettings: vi.fn(), saveSettings: vi.fn(), getCafe: vi.fn() }));
vi.mock("../services/bookingService", () => ({ getBookings: vi.fn(), cancelBooking: vi.fn() }));
vi.mock("../services/menuAdminService", () => ({ uploadImage: vi.fn() }));

const httpError = (status, error) => Object.assign(new Error(error), { response: { status, data: { error } } });
const button = (name) => screen.getByRole("button", { name });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const dialog = () => within(screen.getByRole("dialog"));
const show = (element) => render(<MemoryRouter>{element}</MemoryRouter>);
const signIn = (role) => {
  localStorage.setItem("smartcafe_token", `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.s`);
  localStorage.setItem("smartcafe_role", role);
  localStorage.setItem("smartcafe_email", "me@demo.co");
};

const report = {
  from: "2027-01-01",
  to: "2027-01-03",
  revenue: 1500,
  ordersCount: 12,
  paidCount: 10,
  averageOrder: 150,
  unpaidTotal: 200,
  serviceTotal: 160,
  cancelledCount: 1,
  cancelledTotal: 75,
  byMethod: [{ method: "CASH", total: 900, count: 6 }, { method: "INSTAPAY", total: 600, count: 4 }],
  byDay: [{ date: "2027-01-01", total: 1000, count: 8 }, { date: "2027-01-03", total: 500, count: 4 }],
  byHour: [{ hour: 23, count: 3 }, { hour: 1, count: 2 }, { hour: 9, count: 7 }],
  topItems: [{ name: "Latte", nameAr: "لاتيه", quantity: 9, total: 405 }],
  cancellations: [{ number: 4, date: "2027-01-02", total: 75, by: "Karim", reason: "no milk" }],
  previous: { revenue: 1000, ordersCount: 16 },
};

beforeEach(() => {
  vi.resetAllMocks();
  signIn("ADMIN");
});

afterEach(() => vi.unstubAllEnvs());

describe("report numbers", () => {
  it("uses the Cairo business day that starts at 5 am", () => {
    expect(businessDate(new Date("2027-01-02T02:30:00Z"))).toBe("2027-01-01");
    expect(businessDate(new Date("2027-01-02T03:30:00Z"))).toBe("2027-01-02");
  });

  it("builds the presets and refuses long or backwards ranges", () => {
    expect(presetRange("yesterday", "2027-03-01")).toEqual({ from: "2027-02-28", to: "2027-02-28" });
    expect(presetRange("week", "2027-03-07")).toEqual({ from: "2027-03-01", to: "2027-03-07" });
    expect(presetRange("month", "2027-03-07")).toEqual({ from: "2027-03-01", to: "2027-03-07" });
    expect(validRange("2027-01-01", "2027-04-02")).toBe(true);
    expect(validRange("2027-01-01", "2027-04-03")).toBe(false);
    expect(validRange("2027-01-02", "2027-01-01")).toBe(false);
  });

  it("compares with the previous period and fills quiet days and hours", () => {
    expect(change(1500, 1000)).toBe(50);
    expect(change(12, 16)).toBe(-25);
    expect(change(5, 0)).toBeNull();
    expect(daySeries(report).map((d) => d.value)).toEqual([1000, 0, 500]);
    const hours = hourSeries(report.byHour);
    expect([hours[0].label, hours.at(-1).label]).toEqual(["9", "1"]);
    expect(hours).toHaveLength(17);
    expect(hourSeries([])).toEqual([]);
  });

  it("writes an Arabic WhatsApp summary", () => {
    const text = summaryText(report, "ديمو");
    for (const line of ["تقارير", "ديمو", "من 01/01/2027 إلى 03/01/2027", "المبيعات المدفوعة: 1,500 ج.م", "عدد الطلبات: 12", "إنستاباي: 600 ج.م", "1. لاتيه × 9", "طلبات ملغية: 1 (75 ج.م)"]) {
      expect(text).toContain(line);
    }
    expect(waNumber("010 1234 5678")).toBe("201012345678");
    expect(waNumber("+20 10 1234 5678")).toBe("201012345678");
  });
});

describe("reports page", () => {
  it.each([
    [{ profit: 640, uncostedCount: 3 }, "640 EGP", "3 sold without a cost aren't counted", "المكسب: 640 ج.م"],
    [{ profit: 640, uncostedCount: 0 }, "640 EGP", null, "المكسب: 640 ج.م"],
    [{ profit: null, uncostedCount: 5 }, "-", "Add item costs in the menu", null],
  ])("shows the profit tile for %o", async (extra, value, note, line) => {
    getSummary.mockResolvedValue({ ...report, ...extra });
    show(<ReportsPage />);
    const tile = (await screen.findByText("Profit")).parentElement;
    expect(within(tile).getByText(value)).toBeInTheDocument();
    if (note) expect(tile).toHaveTextContent(note);
    else expect(tile).toHaveTextContent(/^Profit640 EGP$/);
    if (extra.profit === null) expect(within(tile).getByRole("link")).toHaveAttribute("href", "/dashboard/menu");
    const text = summaryText({ ...report, ...extra }, "");
    if (line) expect(text).toContain(line);
    else expect(text).not.toContain("المكسب");
  });

  it("shows tiles, charts with a table fallback, cancellations and sharing", async () => {
    getSummary.mockResolvedValue(report);
    show(<ReportsPage />);
    expect(await screen.findByText("1,500 EGP")).toBeInTheDocument();
    expect(screen.getByText("Up 50% on the previous period")).toBeInTheDocument();
    expect(screen.getByText("Down 25% on the previous period")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Sales by day" })).toHaveTextContent("02/01/20270 EGP");
    expect(screen.getByRole("table", { name: "Orders by hour" })).toHaveTextContent("09:007");
    expect(screen.getByText("Cancelled by Karim")).toBeInTheDocument();
    expect(screen.getByText("Reason: no milk")).toBeInTheDocument();
    const share = screen.getByRole("link", { name: "Share on WhatsApp" });
    expect(share.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(share.getAttribute("href"))).toContain("المبيعات المدفوعة: 1,500 ج.م");
  });

  it("asks for the chosen period and downloads the CSV with auth", async () => {
    getSummary.mockResolvedValue(report);
    getOrdersCsv.mockResolvedValue(new Blob(["a"]));
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    show(<ReportsPage />);
    fireEvent.click(button("Custom"));
    type("From", "2027-01-01");
    type("To", "2027-01-03");
    fireEvent.click(button("Show"));
    await waitFor(() => expect(getSummary).toHaveBeenLastCalledWith("2027-01-01", "2027-01-03", expect.anything()));
    fireEvent.click(await screen.findByRole("button", { name: "Download orders CSV" }));
    await waitFor(() => expect(getOrdersCsv).toHaveBeenCalledWith("2027-01-01", "2027-01-03"));
    await waitFor(() => expect(click).toHaveBeenCalled());
    click.mockRestore();
  });

  it("offers the upgrade on the Basic plan", async () => {
    vi.stubEnv("VITE_SUPPORT_WHATSAPP", "01012345678");
    getSummary.mockRejectedValue(httpError(403, "upgrade your plan"));
    show(<ReportsPage />);
    expect(await screen.findByRole("heading", { name: "This is part of Pro" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Upgrade to Pro" })).toBeInTheDocument();
  });
});

describe("staff page", () => {
  const me = { id: 1, name: "Owner", email: "me@demo.co", role: "ADMIN", active: true };
  const sam = { id: 2, name: "Sam", email: "sam@demo.co", role: "BARISTA", active: true };

  it("creates, edits, resets and deactivates", async () => {
    getStaff.mockResolvedValue([me, sam]);
    createStaff.mockResolvedValue({});
    updateStaff.mockResolvedValue({});
    show(<StaffPage />);
    await screen.findByText("Sam");
    expect(screen.queryByRole("button", { name: "Deactivate Owner" })).toBeNull();

    fireEvent.click(button("Add staff member"));
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    expect(dialog().getByRole("alert")).toHaveTextContent("Enter a name, a valid email");
    type("Name", "Nada");
    type("Email", "nada@demo.co");
    type("Password", "password1");
    fireEvent.change(screen.getByLabelText(/^Role/), { target: { value: "CASHIER" } });
    expect(screen.getByRole("dialog")).toHaveTextContent("closing tables and bookings");
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(createStaff).toHaveBeenCalledWith({ name: "Nada", email: "nada@demo.co", password: "password1", role: "CASHIER" }));

    fireEvent.click(await screen.findByRole("button", { name: "Edit Sam" }));
    fireEvent.change(screen.getByLabelText(/^Role/), { target: { value: "CASHIER" } });
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateStaff).toHaveBeenLastCalledWith(2, { name: "Sam", role: "CASHIER", active: true }));

    fireEvent.click(await screen.findByRole("button", { name: "Reset Sam's password" }));
    type("New password", "password2");
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateStaff).toHaveBeenLastCalledWith(2, { name: "Sam", role: "BARISTA", active: true, password: "password2" }));

    fireEvent.click(await screen.findByRole("button", { name: "Deactivate Sam" }));
    fireEvent.click(dialog().getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(updateStaff).toHaveBeenLastCalledWith(2, { name: "Sam", role: "BARISTA", active: false }));
  });

  it("does not offer a role change on your own account", async () => {
    getStaff.mockResolvedValue([me]);
    show(<StaffPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Owner" }));
    expect(screen.queryByLabelText(/^Role/)).toBeNull();
  });

  it("offers the upgrade on the Basic plan", async () => {
    getStaff.mockRejectedValue(httpError(403, "upgrade your plan"));
    show(<StaffPage />);
    expect(await screen.findByRole("heading", { name: "This is part of Pro" })).toBeInTheDocument();
  });
});

describe("settings page", () => {
  const settings = {
    slug: "demo",
    name: "Demo",
    nameAr: "ديمو",
    phone: "0100",
    logo: "/api/item/image/logo1",
    accentColor: null,
    serviceRate: 0.12,
    instapayHandle: null,
    bookingEnabled: true,
  };

  it("saves the cafe with the rate as a fraction and shows the public links", async () => {
    getSettings.mockResolvedValue(settings);
    saveSettings.mockResolvedValue(settings);
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    show(<SettingsPage />);
    expect(await screen.findByLabelText("Service charge %")).toHaveValue("12");
    type("Service charge %", "40");
    fireEvent.click(button("Save"));
    expect(screen.getByRole("alert")).toHaveTextContent("from 0 to 30");
    type("Service charge %", "14.5");
    fireEvent.change(screen.getByLabelText("Accent colour"), { target: { value: "#224466" } });
    expect(screen.getByTestId("accent-preview")).toHaveStyle({ backgroundColor: "#224466" });
    type("InstaPay handle (optional)", "demo@instapay");
    fireEvent.click(screen.getByLabelText("Accept online bookings"));
    fireEvent.click(button("Save"));
    await waitFor(() =>
      expect(saveSettings).toHaveBeenCalledWith({
        name: "Demo",
        nameAr: "ديمو",
        phone: "0100",
        logo: "/api/item/image/logo1",
        accentColor: "#224466",
        serviceRate: 0.145,
        instapayHandle: "demo@instapay",
        bookingEnabled: false,
      })
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    fireEvent.click(button("Copy the Menu (view only) link"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/c\/demo$/)));
  });

  it("saves and clears the WhatsApp number", async () => {
    getSettings.mockResolvedValue({ ...settings, whatsapp: "01012345678", dailyMessage: true });
    saveSettings.mockResolvedValue(settings);
    show(<SettingsPage />);
    const input = await screen.findByLabelText(/^WhatsApp number/);
    expect(input).toHaveValue("01012345678");
    for (const [typed, sent] of [[" 01198765432 ", "01198765432"], ["", ""]]) {
      fireEvent.change(input, { target: { value: typed } });
      fireEvent.click(button("Save"));
      await waitFor(() => expect(saveSettings).toHaveBeenLastCalledWith(expect.objectContaining({ whatsapp: sent })));
      await waitFor(() => expect(button("Save")).toBeEnabled());
    }
  });

  it.each([{}, { dailyMessage: false }])("hides the WhatsApp number and does not send it when sending is off (%o)", async (extra) => {
    getSettings.mockResolvedValue({ ...settings, whatsapp: "01012345678", ...extra });
    saveSettings.mockResolvedValue(settings);
    show(<SettingsPage />);
    await screen.findByLabelText("Service charge %");
    expect(screen.queryByLabelText(/^WhatsApp number/)).toBeNull();
    fireEvent.click(button("Save"));
    await waitFor(() => expect(saveSettings).toHaveBeenCalled());
    expect(saveSettings.mock.lastCall[0]).not.toHaveProperty("whatsapp");
  });

  it("shows only the password form to other staff", () => {
    signIn("BARISTA");
    show(<SettingsPage />);
    expect(screen.getByRole("form", { name: "Change password" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Place details" })).toBeNull();
    expect(getSettings).not.toHaveBeenCalled();
  });
});

describe("staff bookings", () => {
  it("cancels only after confirming", async () => {
    getBookings.mockResolvedValue([{ id: 3, customerName: "Sara", bookingDate: "2030-01-02", startTime: "10:00", endTime: "11:00", partySize: 2, status: "CONFIRMED" }]);
    cancelBooking.mockResolvedValue({});
    show(<StaffBookingsPage />);
    fireEvent.click(await screen.findByRole("button", { name: /cancel booking/i }));
    expect(cancelBooking).not.toHaveBeenCalled();
    fireEvent.click(dialog().getByRole("button", { name: "Yes, I'm sure" }));
    await waitFor(() => expect(cancelBooking).toHaveBeenCalledWith(3));
    await waitFor(() => expect(screen.queryByRole("button", { name: /cancel booking/i })).toBeNull());
  });
});
