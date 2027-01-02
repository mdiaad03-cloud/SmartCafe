import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

import DashboardOrders, { formatTime, parseOrderDate } from "../components/DashboardOrders/DashboardOrders";
import DashboardTables from "../components/DashboardTables/DashboardTables";
import DashboardPage from "../pages/DashboardPage";
import DashboardLayout from "../components/Dashboard/DashboardLayout";
import TablesPage from "../pages/TablesPage";
import QrCodesPage from "../pages/QrCodesPage";
import PrintSlip from "../components/Dashboard/PrintSlip";
import Banner, { bannerKind } from "../components/Dashboard/Banner";
import { acknowledge, diffOrders, emptyMemory, unacked, waitingCount } from "../components/Dashboard/alerts";
import { alarm, chime } from "../components/Dashboard/sound";
import { confirmPayment, getOrders, updateOrderStatus } from "../services/orderService";
import { deleteTable, endSession, getTableCodes, getTableQrCodes, getTables, openTable, rotateQr } from "../services/tableService";
import { fetchMe } from "../services/authService";
import { finishServiceRequest, getServiceRequests } from "../services/serviceRequestService";

vi.mock("../services/orderService", () => ({ getOrders: vi.fn(), updateOrderStatus: vi.fn(), confirmPayment: vi.fn() }));
vi.mock("../services/tableService", () => ({
  getTables: vi.fn(),
  addTable: vi.fn(),
  updateTable: vi.fn(),
  deleteTable: vi.fn(),
  endSession: vi.fn(),
  getTableQrCodes: vi.fn(),
  rotateQr: vi.fn(),
  getTableCodes: vi.fn(),
  openTable: vi.fn(),
}));
vi.mock("../services/serviceRequestService", () => ({ getServiceRequests: vi.fn(), finishServiceRequest: vi.fn() }));
vi.mock("../services/settingsService", () => ({ getCafe: vi.fn().mockResolvedValue({ name: "Demo", nameAr: "ديمو", slug: "demo", phone: "0100" }) }));
vi.mock("../services/menuService", () => ({ getMenuItems: vi.fn().mockResolvedValue([]) }));
vi.mock("../services/authService", async (original) => ({ ...(await original()), fetchMe: vi.fn().mockResolvedValue({}) }));
vi.mock("../components/Dashboard/sound", () => ({
  chime: vi.fn(),
  alarm: vi.fn(),
  unlockSound: vi.fn().mockResolvedValue(true),
  soundReady: () => false,
  soundWanted: () => false,
  rememberSound: vi.fn(),
}));

const signIn = (role) => {
  localStorage.setItem("smartcafe_token", `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.s`);
  localStorage.setItem("smartcafe_role", role);
};
const httpError = (status, error) => Object.assign(new Error(error), { response: { status, data: { error } } });
const order = (id, status, extra = {}) => ({
  id,
  number: id,
  status,
  paymentStatus: "UNPAID",
  createdAt: new Date().toISOString(),
  total: 100,
  subtotal: 89.29,
  serviceAmount: 10.71,
  tableId: 1,
  tableNumber: 1,
  items: [],
  ...extra,
});
const latte = { id: 5, name: "Latte", nameAr: "لاتيه", quantity: 2, unitPrice: 45, note: "extra hot", addedBy: "Mona", options: [{ name: "Large", nameAr: "كبير" }] };
const button = (name) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
  signIn("ADMIN");
  getOrders.mockResolvedValue([]);
  getServiceRequests.mockResolvedValue([]);
  getTables.mockResolvedValue([]);
  getTableCodes.mockResolvedValue([]);
});

afterEach(() => vi.useRealTimers());

describe("orders board", () => {
  it("groups by status, oldest first, and shows every item detail", () => {
    render(
      <DashboardOrders
        orders={[
          order(1, "READY"),
          order(3, "PENDING", { createdAt: "2030-01-01T10:05:00" }),
          order(2, "PENDING", { createdAt: "2030-01-01T10:00:00", items: [latte] }),
          order(4, "PREPARING"),
        ]}
      />
    );
    const pending = screen.getByRole("region", { name: "New" });
    expect(within(pending).getAllByRole("article").map((a) => a.getAttribute("aria-label"))).toEqual(["Order 2", "Order 3"]);
    const card = within(pending).getByRole("article", { name: "Order 2" });
    for (const text of ["Latte", "Large", "extra hot", "For Mona"]) {
      expect(within(card).getByText(text)).toBeInTheDocument();
    }
    expect(within(card).getByRole("listitem")).toHaveTextContent("2");
  });

  it("warns after 10 minutes", () => {
    const now = Date.parse("2030-01-01T10:12:00Z");
    render(<DashboardOrders now={now} orders={[order(1, "PENDING", { createdAt: "2030-01-01T10:00:00" }), order(2, "PENDING", { createdAt: "2030-01-01T10:08:00" })]} />);
    expect(screen.getByRole("article", { name: "Order 1" })).toHaveTextContent("Late · 12 min ago");
    expect(screen.getByRole("article", { name: "Order 2" })).not.toHaveTextContent("Late");
  });

  it("moves orders along, including delivered", () => {
    const onStatusChange = vi.fn();
    render(<DashboardOrders orders={[order(1, "PENDING"), order(2, "PREPARING"), order(3, "READY")]} onStatusChange={onStatusChange} />);
    fireEvent.click(button("Start preparing"));
    fireEvent.click(button("Mark ready"));
    fireEvent.click(button("Delivered"));
    expect(onStatusChange.mock.calls).toEqual([
      [1, "PREPARING"],
      [2, "READY"],
      [3, "DELIVERED"],
    ]);
  });

  it("hides cancel and payment from a barista and keeps payment rules", () => {
    const orders = [order(1, "PENDING"), order(2, "READY", { paymentStatus: "PAID", paymentMethod: "CARD" }), order(3, "DELIVERED")];
    const { rerender } = render(<DashboardOrders orders={orders} />);
    fireEvent.click(button("Show finished (1)"));
    expect(screen.getAllByRole("button", { name: "Confirm payment" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Cancel order" })).toHaveLength(1);
    expect(screen.getByText("Paid · Card")).toBeInTheDocument();
    rerender(<DashboardOrders orders={orders} canManage={false} />);
    expect(screen.queryByRole("button", { name: "Confirm payment" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
  });

  it("asks for a reason before cancelling", () => {
    const onStatusChange = vi.fn();
    const confirm = vi.spyOn(window, "confirm");
    render(<DashboardOrders orders={[order(7, "PENDING")]} onStatusChange={onStatusChange} />);
    fireEvent.click(button("Cancel order"));
    const dialog = screen.getByRole("dialog", { name: "Cancel order 7" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel the order" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Choose or write a reason.");
    expect(onStatusChange).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByLabelText("Item ran out"));
    fireEvent.change(within(dialog).getByLabelText("Details"), { target: { value: "no milk" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel the order" }));
    expect(onStatusChange).toHaveBeenCalledWith(7, "CANCELLED", "Item ran out - no milk");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("lets staff pick the payment method, starting from the requested one", () => {
    const onConfirmPayment = vi.fn();
    render(<DashboardOrders orders={[order(7, "PENDING", { paymentStatus: "REQUESTED", paymentMethod: "WALLET" })]} onConfirmPayment={onConfirmPayment} />);
    fireEvent.click(button("Confirm payment"));
    expect(screen.getByLabelText("Wallet")).toBeChecked();
    fireEvent.click(screen.getByLabelText("InstaPay"));
    fireEvent.click(button("Confirm 100 EGP"));
    expect(onConfirmPayment).toHaveBeenCalledWith(7, "INSTAPAY");
  });

  it("parses naive and Z timestamps as UTC", () => {
    expect(parseOrderDate("2026-12-13T17:32:19.426366").toISOString()).toBe("2026-12-13T17:32:19.426Z");
    expect(parseOrderDate("2026-12-13T17:32:19.426Z").toISOString()).toBe("2026-12-13T17:32:19.426Z");
    expect(formatTime(null)).toBe("");
  });

  it("applies server answers and explains refusals", async () => {
    confirmPayment.mockRejectedValueOnce(httpError(400, "order is cancelled")).mockResolvedValue({ id: 7, paymentStatus: "PAID", paymentMethod: "CASH" });
    updateOrderStatus.mockRejectedValue(httpError(400, "paid order can not be cancelled"));
    getOrders.mockResolvedValue([order(7, "PENDING")]);
    signIn("CASHIER");
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    const pay = async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Confirm payment" }));
      fireEvent.click(button("Confirm 100 EGP"));
    };
    await pay();
    expect(await screen.findByText("This order is cancelled.")).toBeInTheDocument();
    fireEvent.click(button("Cancel order"));
    fireEvent.click(screen.getByLabelText("Ordered by mistake"));
    fireEvent.click(button("Cancel the order"));
    expect(await screen.findByText("A paid order can't be cancelled.")).toBeInTheDocument();
    expect(updateOrderStatus).toHaveBeenCalledWith(7, "CANCELLED", undefined, "Ordered by mistake");
    await pay();
    expect(await screen.findByText("Paid · Cash")).toBeInTheDocument();
    expect(confirmPayment).toHaveBeenLastCalledWith(7, "CASH");
  });
});

describe("alerts", () => {
  it("chimes only for orders not seen before", () => {
    let memory = emptyMemory();
    let diff = diffOrders([order(1, "PENDING")], memory);
    expect(diff.fresh).toEqual([]);
    diff = diffOrders([order(1, "PENDING"), order(2, "PENDING"), order(3, "PREPARING")], diff.memory);
    expect(diff.fresh).toEqual([2]);
    expect(diffOrders([order(2, "PENDING")], diff.memory).fresh).toEqual([]);
  });

  it("rings for requests until acknowledged", () => {
    const requests = [{ id: 1 }, { id: 2 }];
    const memory = acknowledge([requests[0]], emptyMemory());
    expect(unacked(requests, memory)).toEqual([requests[1]]);
    expect(unacked(requests, acknowledge(requests, memory))).toEqual([]);
    expect(waitingCount([order(1, "PENDING"), order(2, "READY")], requests)).toBe(3);
  });

  it("polls, beeps, counts in the title and closes requests", async () => {
    vi.useFakeTimers();
    getOrders.mockResolvedValueOnce([order(1, "PENDING")]).mockResolvedValue([order(1, "PENDING"), order(2, "PENDING")]);
    getServiceRequests.mockResolvedValue([{ id: 9, type: "BILL", tableNumber: 3, createdAt: new Date().toISOString() }]);
    finishServiceRequest.mockResolvedValue();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(screen.getByText("Table 3 wants the bill")).toBeInTheDocument();
    expect(document.title).toBe("(2) Smart Cafe");
    expect(alarm).toHaveBeenCalledTimes(1);
    expect(chime).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(chime).toHaveBeenCalledWith(1);
    expect(document.title).toBe("(3) Smart Cafe");
    expect(alarm.mock.calls.length).toBeGreaterThan(1);

    fireEvent.click(button("Got it, stop the sound"));
    const rung = alarm.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(alarm).toHaveBeenCalledTimes(rung);
    expect(chime).toHaveBeenCalledTimes(1);

    getServiceRequests.mockResolvedValue([]);
    fireEvent.click(button("Done"));
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(finishServiceRequest).toHaveBeenCalledWith(9);
    expect(screen.queryByText("Table 3 wants the bill")).toBeNull();
  });

  it("keeps ringing but does not redraw the board while the tab is hidden", async () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    getOrders.mockResolvedValueOnce([]).mockResolvedValue([order(2, "PENDING")]);
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    await act(() => vi.advanceTimersByTimeAsync(10));
    hidden.mockReturnValue(true);
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(chime).toHaveBeenCalledWith(1);
    expect(document.title).toBe("(1) Smart Cafe");
    expect(screen.queryByRole("article")).toBeNull();
    hidden.mockReturnValue(false);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByRole("article", { name: "Order 2" })).toBeInTheDocument();
    hidden.mockRestore();
  });
});

describe("role navigation", () => {
  const all = ["Orders", "Tables", "Bookings", "Menu", "Reports", "Staff", "QR codes", "Settings"];

  it.each([
    ["ADMIN", all, false],
    ["SUPER_ADMIN", all, true],
    ["CASHIER", ["Orders", "Tables", "Bookings", "Settings"], false],
    ["BARISTA", ["Orders", "Tables", "Settings"], false],
  ])("%s sees only its sections", async (role, links, platform) => {
    signIn(role);
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <DashboardLayout />
      </MemoryRouter>
    );
    const nav = screen.getByRole("navigation", { name: "Dashboard sections" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(links);
    expect(Boolean(screen.queryByRole("link", { name: "Platform" }))).toBe(platform);
    expect(await screen.findByText("Demo")).toBeInTheDocument();
  });

  it.each([["Mona", "Mona · Owner"], ["Admin", "Owner"], ["", "Owner"]])("shows the user name %j beside the role", async (name, line) => {
    signIn("ADMIN");
    localStorage.setItem("smartcafe_user_name", name);
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <DashboardLayout />
      </MemoryRouter>
    );
    expect((await screen.findByText("Demo")).closest("div")).toHaveTextContent(`Demo${line}`);
  });
});

describe("subscription banner", () => {
  it("picks the right message", () => {
    const base = { active: true, status: "ACTIVE", trial: false, daysLeft: 20, paidUntil: "2030-01-01" };
    expect(bannerKind(base, "2027-01-01")).toBeNull();
    expect(bannerKind({ ...base, trial: true }, "2027-01-01")).toBe("trial");
    expect(bannerKind({ ...base, daysLeft: -1 }, "2027-01-01")).toBe("grace");
    expect(bannerKind({ ...base, active: false }, "2027-01-01")).toBe("expired");
    expect(bannerKind({ ...base, status: "SUSPENDED", active: false }, "2027-01-01")).toBe("suspended");
  });

  it("reminds about renewal in the last week of a paid subscription", () => {
    const status = { active: true, status: "ACTIVE", trial: false, paidUntil: "2030-01-01" };
    expect(bannerKind({ ...status, daysLeft: 8 }, "2027-01-01")).toBeNull();
    expect(bannerKind({ ...status, daysLeft: null }, "2027-01-01")).toBeNull();
    expect(bannerKind({ ...status, daysLeft: 3, trial: true }, "2027-01-01")).toBe("trial");
    vi.stubEnv("VITE_SUPPORT_WHATSAPP", "01012345678");
    const { rerender } = render(<Banner status={{ ...status, daysLeft: 7 }} />);
    expect(screen.getByRole("status")).toHaveTextContent("7 days until your subscription renews");
    expect(screen.getByRole("link")).toBeInTheDocument();
    rerender(<Banner status={{ ...status, daysLeft: 0 }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Your subscription ends today");
    vi.unstubAllEnvs();
  });

  it("links to WhatsApp only when a number is configured", () => {
    const status = { active: true, trial: true, daysLeft: 9, name: "Demo" };
    const { unmount } = render(<Banner status={status} />);
    expect(screen.getByRole("status")).toHaveTextContent("9 days left in your free trial");
    expect(screen.queryByRole("link")).toBeNull();
    unmount();
    vi.stubEnv("VITE_SUPPORT_WHATSAPP", "01012345678");
    render(<Banner status={status} />);
    expect(screen.getByRole("link").getAttribute("href")).toMatch(/^https:\/\/wa\.me\/201012345678\?text=/);
    vi.unstubAllEnvs();
  });
});

describe("lock screen", () => {
  const ok = { name: "Demo", active: true, status: "ACTIVE", trial: false, daysLeft: 20, paidUntil: "2099-01-01" };
  const expired = { ...ok, active: false, daysLeft: -9, paidUntil: "2020-01-01" };
  const suspended = { ...ok, active: false, status: "SUSPENDED" };
  const open = async (role, path, cafe) => {
    signIn(role);
    vi.stubEnv("VITE_SUPPORT_WHATSAPP", "01012345678");
    fetchMe.mockResolvedValueOnce({ cafe });
    await act(async () =>
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<p>The page</p>} />
              <Route path="*" element={<p>The page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      )
    );
  };
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["ADMIN", "/dashboard/menu", expired, "Your subscription has ended"],
    ["CASHIER", "/dashboard", suspended, "Your account is stopped"],
    ["ADMIN", "/dashboard/reports", expired, "Your subscription has ended"],
    ["ADMIN", "/dashboard/tables", suspended, "Your account is stopped"],
    ["ADMIN", "/dashboard/settings", suspended, "Your account is stopped"],
  ])("replaces the page for %s on %s", async (role, path, cafe, title) => {
    await open(role, path, cafe);
    const card = within(screen.getByRole("alert"));
    expect(card.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(decodeURIComponent(card.getByRole("link", { name: "Message support on WhatsApp" }).href)).toMatch(/wa\.me\/201012345678.*Demo/);
    expect(screen.queryByText("The page")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Dashboard sections" })).toBeInTheDocument();
    expect(button("Log out")).toBeInTheDocument();
  });

  it.each([
    ["ADMIN", "/dashboard", expired, "Guests can't order until you renew."],
    ["CASHIER", "/dashboard/tables", expired, "Guests can't order until you renew."],
    ["ADMIN", "/dashboard/settings", expired, "Guests can't order until you renew."],
    ["SUPER_ADMIN", "/dashboard/menu", expired, "Guests can't order until you renew."],
    ["SUPER_ADMIN", "/dashboard", suspended, "This account is suspended"],
  ])("leaves the page to %s on %s, under the banner", async (role, path, cafe, banner) => {
    await open(role, path, cafe);
    expect(screen.getByText("The page")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(banner);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("only reminds a paid cafe with 5 days left", async () => {
    await open("ADMIN", "/dashboard/menu", { ...ok, daysLeft: 5 });
    expect(screen.getByText("The page")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("5 days until your subscription renews");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("unlocks on a reload after the cafe is active again, without a new login", async () => {
    localStorage.setItem("smartcafe_staff_cafe", JSON.stringify(suspended));
    await open("ADMIN", "/dashboard/menu", ok);
    expect(screen.getByText("The page")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("printing", () => {
  const data = order(4, "READY", { items: [latte], paymentStatus: "PAID", paymentMethod: "CARD", total: 100 });
  const cafe = { name: "Demo", nameAr: "ديمو", phone: "01000000000" };

  it("prints a receipt that says it is not a tax receipt", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const done = vi.fn();
    render(<PrintSlip order={data} kind="receipt" cafe={cafe} onDone={done} />);
    const slip = document.querySelector(".print-slip");
    for (const text of ["Not a tax receipt", "Demo", "01000000000", "Latte", "Large", "Service", "10.71", "100 EGP", "Card", "Order 4"]) {
      expect(slip).toHaveTextContent(text);
    }
    expect(print).toHaveBeenCalled();
    window.dispatchEvent(new Event("afterprint"));
    expect(done).toHaveBeenCalled();
    print.mockRestore();
  });

  it("prints a kitchen ticket with notes and no prices", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<PrintSlip order={data} kind="ticket" cafe={cafe} onDone={() => {}} />);
    const slip = document.querySelector(".print-slip");
    expect(slip).toHaveTextContent("extra hot");
    expect(slip).toHaveTextContent("For Mona");
    expect(slip).not.toHaveTextContent("EGP");
    print.mockRestore();
  });
});

describe("tables", () => {
  const busy = { id: 1, number: 1, seats: 4, status: "OCCUPIED" };
  const show = () => {
    getTables.mockResolvedValue([busy, { id: 2, number: 2, seats: 2, status: "AVAILABLE" }]);
    render(<TablesPage />);
  };

  it("does not count finished or cancelled orders as open", () => {
    render(<DashboardTables tables={[busy]} orders={["PENDING", "DELIVERED", "CANCELLED"].map((s, i) => order(i, s))} />);
    expect(screen.getByText("Open orders: 1")).toBeInTheDocument();
  });

  it("explains unpaid orders and forces only after a second confirmation", async () => {
    endSession.mockRejectedValueOnce(httpError(400, "table has unpaid orders")).mockResolvedValue({});
    show();
    fireEvent.click(await screen.findByRole("button", { name: "End session" }));
    expect(await screen.findByRole("dialog", { name: "Table 1 still has unpaid orders" })).toBeInTheDocument();
    expect(endSession).toHaveBeenLastCalledWith(1, undefined, false);
    fireEvent.click(button("End it anyway"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(endSession).toHaveBeenLastCalledWith(1, undefined, true);
  });

  it("shows why a table can not be deleted", async () => {
    deleteTable.mockRejectedValue(httpError(400, "table has an active session"));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Delete table 1" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The table has an open session.");
  });

  it("gives a barista no management actions", async () => {
    signIn("BARISTA");
    show();
    expect(await screen.findByText("1 of 2 occupied")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Current table code")).toBeNull();
    expect(getTableCodes).not.toHaveBeenCalled();
  });

  it("shows a cashier the current code and opens a free table", async () => {
    signIn("CASHIER");
    getTableCodes.mockResolvedValueOnce([{ tableId: 1, code: "4829" }]).mockResolvedValue([
      { tableId: 1, code: "4829" },
      { tableId: 2, code: "7310" },
    ]);
    openTable.mockResolvedValue({ tableId: 2, code: "7310" });
    show();
    expect(await screen.findByText("4829")).toHaveAttribute("dir", "ltr");
    expect(screen.queryByText("7310")).toBeNull();
    expect(screen.queryByRole("button", { name: "Open table 1" })).toBeNull();
    getTables.mockResolvedValue([busy, { id: 2, number: 2, seats: 2, status: "OCCUPIED" }]);
    fireEvent.click(button("Open table 2"));
    expect(await screen.findByText("7310")).toBeInTheDocument();
    expect(openTable).toHaveBeenCalledWith(2);
  });

  it("says when a table could not be opened", async () => {
    openTable.mockRejectedValue(new Error("offline"));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Open table 2" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(openTable).toHaveBeenCalledWith(2);
  });

  it("still lists the tables when the codes can not be loaded", async () => {
    getTableCodes.mockRejectedValue(new Error("offline"));
    show();
    expect(await screen.findByText("1 of 2 occupied")).toBeInTheDocument();
    expect(button("Open table 2")).toBeEnabled();
    expect(screen.queryByText("Current table code")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("drops the codes when a refresh can not load them, and keeps the tables", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    getTableCodes.mockResolvedValueOnce([{ tableId: 1, code: "4829" }]).mockRejectedValue(new Error("offline"));
    show();
    expect(await screen.findByText("4829")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(getTableCodes).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("4829")).toBeNull();
    expect(screen.getByText("1 of 2 occupied")).toBeInTheDocument();
  });

  it("replaces a QR code only after a warning", async () => {
    getTableQrCodes.mockResolvedValue([{ ...busy, qrToken: "old-token-1" }]);
    rotateQr.mockResolvedValue({ ...busy, qrToken: "new-token-2" });
    render(
      <MemoryRouter>
        <QrCodesPage />
      </MemoryRouter>
    );
    expect(await screen.findByText("Scan with your camera and order from your seat")).toBeInTheDocument();
    expect(button("Download all codes (ZIP)")).toBeEnabled();
    fireEvent.click(button("Replace the code of table 1"));
    expect(screen.getByRole("dialog")).toHaveTextContent("printed code stops working");
    expect(rotateQr).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace code" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Code replaced");
    expect(rotateQr).toHaveBeenCalledWith(1);
  });
});
