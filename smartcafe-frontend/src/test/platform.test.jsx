import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import api from "../services/api";
import SuperPage from "../pages/SuperPage";
import SuperCafePage from "../pages/SuperCafePage";

vi.mock("../services/api", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const httpError = (status, error) => Object.assign(new Error(error), { response: { status, data: { error } } });
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const button = (name) => screen.getByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const PASSWORD = "Xk7-once-only";

const cafe = (patch) => ({
  id: 5,
  slug: "mona",
  name: "Mona Cafe",
  nameAr: "كافيه منى",
  phone: "01012345678",
  ownerName: "Mona",
  ownerEmail: "m@mona.co",
  status: "ACTIVE",
  plan: "BASIC",
  trial: false,
  active: true,
  paidUntil: "2027-01-14",
  daysLeft: 12,
  createdAt: ago(40),
  tables: 8,
  ordersLast30: 240,
  lastOrderAt: ago(1),
  ordersToday: 9,
  revenueToday: 1250,
  hasOwner: true,
  ...patch,
});
const demo = cafe({ id: 1, slug: "demo", name: "Smart Cafe", phone: null, ownerName: null, ownerEmail: null, daysLeft: 26661, lastOrderAt: null, hasOwner: false });
const overview = { cafes: 10, paying: 6, trials: 3, expired: 1, suspended: 0, mrr: 5000, revenueThisMonth: 4200, signupsThisMonth: 2, ordersToday: 31, revenueToday: 2750 };
const days = Array.from({ length: 14 }, (_, i) => ({ date: `2026-12-${18 + i}`, revenue: i * 100, orders: i }));
const activity = {
  today: { date: "2026-12-31", revenue: 1250, orders: 9 },
  unpaidToday: 85,
  cancelledToday: 2,
  days,
  topItems: [{ name: "Latte", nameAr: "لاتيه", quantity: 44 }],
};

// What the server answers for each address; an Error is thrown.
let server;
const reply = async (url) => {
  const answer = server[url];
  if (answer === undefined) throw httpError(404, "not found");
  if (answer instanceof Error) throw answer;
  return { data: answer };
};

function show(path = "/super") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/super" element={<SuperPage />} />
        <Route path="/super/cafes/:id" element={<SuperCafePage />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("smartcafe_role", "SUPER_ADMIN");
  localStorage.setItem("smartcafe_email", "me@platform.co");
  localStorage.setItem("smartcafe_user_name", "Mohamed");
  server = {
    "/api/admin/overview": overview,
    "/api/admin/cafes": [cafe(), demo],
    "/api/admin/cafes/5/activity": activity,
    "/api/admin/cafes/1/activity": activity,
    "/api/admin/cafes/5/payments": [{ id: 1, months: 2, amount: 598, method: "INSTAPAY", note: "ref 12", createdAt: "2026-12-01T09:00:00" }],
    "/api/admin/cafes/5/support": [],
  };
  api.get.mockImplementation(reply);
  api.post.mockImplementation(reply);
  api.put.mockResolvedValue({ data: {} });
});

describe("platform header", () => {
  it("greets by name and renames", async () => {
    api.put.mockResolvedValue({ data: { email: "me@platform.co", name: "Mohamed Diaa", role: "SUPER_ADMIN" } });
    show();
    expect(screen.getByText("Hello, Mohamed")).toBeInTheDocument();
    expect(screen.getByText("me@platform.co")).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("link", { name: "Demo cafe" })).toHaveAttribute("href", "/dashboard");
    fireEvent.click(button("Change your name"));
    type("Your name", "  ");
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    expect(dialog().getByRole("alert")).toHaveTextContent("Enter your name.");
    type("Your name", " Mohamed Diaa ");
    fireEvent.click(dialog().getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Hello, Mohamed Diaa")).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith("/api/auth/profile", { name: "Mohamed Diaa" });
    expect(localStorage.getItem("smartcafe_user_name")).toBe("Mohamed Diaa");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["Admin", ""])("does not greet with the stored name %j", (name) => {
    localStorage.setItem("smartcafe_user_name", name);
    show();
    expect(screen.getByText("Hello there")).toBeInTheDocument();
    expect(screen.queryByText(/Admin/)).toBeNull();
    fireEvent.click(button("Add your name"));
    expect(screen.getByLabelText("Your name")).toHaveValue("");
  });
});

describe("platform page", () => {
  it("shows the totals, the goal and the cafes, the demo one last and bare", async () => {
    server["/api/admin/cafes"] = [demo, cafe()];
    show();
    expect(await screen.findByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    expect(screen.getByText(/15,000 EGP to go/)).toBeInTheDocument();
    expect(screen.getByText("31")).toBeInTheDocument();
    expect(screen.getByText("Cafe sales: 2,750 EGP")).toBeInTheDocument();
    expect(screen.getByText("3 on trial")).toBeInTheDocument();

    const [mona, platform] = screen.getAllByRole("listitem");
    expect(within(mona).getByRole("heading", { name: "Mona Cafe" })).toBeInTheDocument();
    expect(mona).toHaveTextContent("Orders today9");
    expect(mona).toHaveTextContent("Sales today1,250 EGP");
    expect(mona).toHaveTextContent("12 days left");
    expect(within(mona).getByRole("link", { name: "Message Mona Cafe on WhatsApp" })).toHaveAttribute("href", "https://wa.me/201012345678");
    expect(within(mona).getByRole("link", { name: "Follow cafe: Mona Cafe" })).toHaveAttribute("href", "/super/cafes/5");
    expect(within(platform).getByText("Demo")).toBeInTheDocument();
    expect(platform).not.toHaveTextContent(/days left|26661/);
    expect(within(platform).queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    // Nothing to follow up: the demo cafe never counts.
    expect(screen.queryByRole("heading", { name: "Needs a follow-up" })).toBeNull();
  });

  it("works while the server does not send the new fields", async () => {
    const old = { ...cafe() };
    for (const key of ["ordersToday", "revenueToday", "hasOwner"]) delete old[key];
    const { ordersToday: _orders, revenueToday: _revenue, ...oldOverview } = overview;
    server["/api/admin/cafes"] = [old];
    server["/api/admin/overview"] = oldOverview;
    show();
    expect(await screen.findByText("Cafe sales: 0 EGP")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Orders today0Sales today0 EGP");
    expect(screen.queryByRole("heading", { name: "Needs a follow-up" })).toBeNull();
    expect(document.body).not.toHaveTextContent(/NaN|undefined/);
  });

  it("lists each cafe that needs a follow-up once, the most urgent first", async () => {
    server["/api/admin/cafes"] = [
      cafe({ id: 2, name: "Quiet", lastOrderAt: ago(9) }),
      cafe({ id: 3, name: "Ending", daysLeft: 3, lastOrderAt: null }),
      cafe({ id: 4, name: "Over", active: false, daysLeft: -10 }),
      cafe({ id: 6, name: "Stopped", status: "SUSPENDED" }),
      cafe({ id: 7, name: "No login", hasOwner: false, active: false }),
      cafe({ id: 8, name: "Brand new", createdAt: ago(2), lastOrderAt: null }),
      cafe({ id: 9, name: "Fine" }),
      demo,
    ];
    show();
    const section = await screen.findByRole("region", { name: "Needs a follow-up" });
    const rows = within(section).getAllByRole("link");
    expect(rows.map((row) => row.textContent)).toEqual([
      "No loginThe owner has no login",
      "OverExpired",
      "StoppedSuspended",
      "Ending3 days left",
      "QuietNo orders for a week",
    ]);
    expect(rows[0]).toHaveAttribute("href", "/super/cafes/7");
  });

  it("turns WhatsApp into a renewal reminder from a week before the end", async () => {
    server["/api/admin/cafes"] = [
      cafe({ id: 2, name: "Eight", daysLeft: 8 }),
      cafe({ id: 3, name: "Seven", daysLeft: 7 }),
      cafe({ id: 4, name: "Over", active: false, daysLeft: -9, ownerName: null }),
      { ...demo, phone: "01012345678", daysLeft: 2 },
    ];
    show();
    expect(await screen.findByRole("link", { name: "Message Eight on WhatsApp" })).toHaveAttribute("href", "https://wa.me/201012345678");
    const text = (name) => new URL(screen.getByRole("link", { name: `Remind to renew: ${name}` }).href).searchParams.get("text");
    expect(text("Seven")).toBe("Hi Mona, the Smart Cafe subscription of Seven has 7 days left. Shall we renew it?");
    expect(text("Over")).toBe("Hi Over, the Smart Cafe subscription of Over has ended. Shall we renew it and turn orders back on?");
    expect(screen.getByRole("link", { name: "Message Smart Cafe on WhatsApp" })).toHaveAttribute("href", "https://wa.me/201012345678");
  });

  it("searches by name, phone or email", async () => {
    server["/api/admin/cafes"] = [cafe(), cafe({ id: 6, name: "Nile", nameAr: "النيل", slug: "nile", phone: "01155555555", ownerName: "Ali", ownerEmail: "ali@nile.co" })];
    show();
    await screen.findByRole("heading", { name: "Nile" });
    const names = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    for (const text of ["nil", "0115", "ALI@nile", "النيل"]) {
      type("Search by name, phone or email", text);
      expect(names()).toEqual(["Nile"]);
    }
    type("Search by name, phone or email", "nobody");
    expect(names()).toEqual([]);
    expect(screen.getByText("No cafe matches.")).toBeInTheDocument();
  });

  it("offers to add the first cafe and to retry a failed load", async () => {
    server["/api/admin/overview"] = new Error("offline");
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the data.");
    server["/api/admin/overview"] = overview;
    server["/api/admin/cafes"] = [demo];
    fireEvent.click(button("Retry"));
    expect(await screen.findByText(/No cafes yet/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Add a cafe" })[1]);
    expect(screen.getByRole("dialog", { name: "Add a cafe" })).toBeInTheDocument();
  });
});

describe("adding a cafe", () => {
  const values = { "Cafe or restaurant name": " Nile ", "Owner name": "Ali", "Mobile number": "01155555555", Email: " ali@nile.co " };
  const submit = () => fireEvent.click(dialog().getByRole("button", { name: "Add a cafe" }));
  const open = async () => {
    show();
    await screen.findByRole("progressbar");
    fireEvent.click(button("Add a cafe"));
  };

  it("validates and explains what the server refuses", async () => {
    await open();
    expect(screen.getByLabelText(/^Plan/)).toHaveValue("PRO");
    expect(dialog().getByText("The cafe starts with a 14-day trial.")).toBeInTheDocument();
    const steps = [
      [{}, "Enter the cafe or restaurant name."],
      [{ "Cafe or restaurant name": "Nile" }, "Enter the owner name."],
      [{ "Owner name": "Ali", "Mobile number": "12" }, "Enter a valid mobile number."],
      [{ "Mobile number": "01155555555", Email: "ali" }, "Enter a valid email."],
    ];
    for (const [patch, message] of steps) {
      Object.entries(patch).forEach(([label, value]) => type(label, value));
      submit();
      expect(dialog().getByRole("alert")).toHaveTextContent(message);
    }
    expect(api.post).not.toHaveBeenCalled();
    type("Email", "ali@nile.co");
    server["/api/admin/cafes"] = httpError(409, "email already used");
    submit();
    expect(await dialog().findByText("That email is already used.")).toBeInTheDocument();
    expect(screen.getByLabelText("Cafe or restaurant name")).toHaveValue("Nile");
  });

  it("shows the login once, keeps it out of storage and closes only with Done", async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error("denied")).mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const log = vi.spyOn(console, "log");
    const created = cafe({ id: 6, name: "Nile", phone: "01155555555" });
    api.post.mockResolvedValue({ data: { cafe: created, email: "ali@nile.co", password: PASSWORD } });
    await open();
    Object.entries(values).forEach(([label, value]) => type(label, value));
    submit();

    expect(await screen.findByRole("dialog", { name: "Login of Nile" })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/admin/cafes", { cafeName: "Nile", ownerName: "Ali", phone: "01155555555", email: "ali@nile.co", plan: "PRO" });
    expect(screen.getByText(PASSWORD)).toHaveAttribute("dir", "ltr");
    expect(screen.getByText(`${window.location.origin}/login`)).toBeInTheDocument();
    expect(dialog().getByText(/shown only once/)).toBeInTheDocument();

    fireEvent.click(button("Copy the login"));
    expect(await dialog().findByRole("alert")).toHaveTextContent("Could not copy.");
    fireEvent.click(button("Copy the login"));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    const text = writeText.mock.calls[1][0];
    expect(text).toContain("ali@nile.co");
    expect(text).toContain(PASSWORD);
    expect(text).toContain("/login");
    const send = screen.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href");
    expect(send).toMatch(/^https:\/\/wa\.me\/201155555555\?text=/);
    expect(decodeURIComponent(send)).toContain(PASSWORD);

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("dialog").parentElement);
    expect(screen.getByText(PASSWORD)).toBeInTheDocument();

    expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + window.location.href).not.toContain(PASSWORD);
    expect(JSON.stringify(log.mock.calls)).not.toContain(PASSWORD);
    log.mockRestore();

    fireEvent.click(button("Done"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.documentElement.innerHTML).not.toContain(PASSWORD);
    // The list was loaded again with the new cafe.
    expect(api.get.mock.calls.filter(([url]) => url === "/api/admin/cafes")).toHaveLength(2);
  });
});

describe("one cafe", () => {
  const open = async (id = 5) => {
    show(`/super/cafes/${id}`);
    await screen.findByRole("heading", { level: 1 });
  };

  it("shows the contact details, today and the last days", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Mona Cafe");
    expect(screen.getByText("m@mona.co")).toHaveAttribute("dir", "ltr");
    expect(screen.getByText("01012345678")).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("link", { name: "Open the menu" })).toHaveAttribute("href", "/c/mona");
    const today = within(await screen.findByRole("region", { name: "Today" }));
    expect(today.getByText("Sales").parentElement).toHaveTextContent("Sales1,250 EGP");
    expect(today.getByText("Orders").parentElement).toHaveTextContent("Orders9");
    expect(today.getByText("Cancelled").parentElement).toHaveTextContent("Cancelled2");
    expect(today.getByText("Not paid yet").parentElement).toHaveTextContent("Not paid yet85 EGP");
    expect(screen.getByRole("table", { name: "Sales of the last 14 days" })).toHaveTextContent("31/12/20261,300 EGP");
    expect(screen.getByRole("region", { name: "Top items in 30 days" })).toHaveTextContent("Latte44");
    expect(screen.getByRole("link", { name: /All cafes/ })).toHaveAttribute("href", "/super");
  });

  it("keeps the subscription usable when the numbers fail", async () => {
    delete server["/api/admin/cafes/5/activity"];
    await open();
    expect(await screen.findByText("Could not load the numbers of this cafe.")).toBeInTheDocument();
    expect(button("Record payment")).toBeInTheDocument();
    server["/api/admin/cafes/5/activity"] = { ...activity, days: days.map((d) => ({ ...d, revenue: 0 })), topItems: [] };
    fireEvent.click(button("Retry"));
    expect(await screen.findByText("No sales in the last 14 days.")).toBeInTheDocument();
  });

  it("says when the cafe is not there or the list fails", async () => {
    await open(77);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("This cafe was not found.");
    document.body.innerHTML = "";
    server["/api/admin/cafes"] = new Error("offline");
    show("/super/cafes/5");
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the data.");
    server["/api/admin/cafes"] = [cafe()];
    fireEvent.click(button("Retry"));
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Mona Cafe");
  });

  it("shows no subscription or owner account for the demo cafe", async () => {
    await open(1);
    await screen.findByRole("region", { name: "Today" });
    expect(screen.getByText("Demo")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Subscription" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Owner account" })).toBeNull();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith("/api/admin/cafes/1/payments", expect.anything());
  });

  it("records a payment with the plan price and shows the history", async () => {
    await open();
    expect(screen.getByText("Runs until 14/01/2027", { exact: false })).toBeInTheDocument();
    expect(await screen.findByText("2 month(s) · InstaPay")).toBeInTheDocument();
    fireEvent.click(button("Record payment"));
    expect(screen.getByLabelText("Amount (EGP)")).toHaveValue("299");
    type("Months", "13");
    fireEvent.click(dialog().getByRole("button", { name: "Record payment" }));
    expect(dialog().getByRole("alert")).toHaveTextContent("1 to 12");
    type("Months", "3");
    expect(screen.getByLabelText("Amount (EGP)")).toHaveValue("897");
    type("Method", "INSTAPAY");
    type("Note", "ref 9");
    api.post.mockResolvedValue({ data: {} });
    server["/api/admin/cafes/5/payments"] = [{ id: 2, months: 3, amount: 897, method: "INSTAPAY", note: "ref 9", createdAt: "2027-01-02T09:00:00" }];
    fireEvent.click(dialog().getByRole("button", { name: "Record payment" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/admin/cafes/5/payments", { months: 3, amount: 897, method: "INSTAPAY", note: "ref 9" }));
    expect(await screen.findByText("3 month(s) · InstaPay")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("suspends and changes the plan only after confirming", async () => {
    await open();
    fireEvent.click(button("Suspend"));
    expect(screen.getByRole("dialog")).toHaveTextContent("the cafe will see a message to contact you");
    expect(api.put).not.toHaveBeenCalled();
    fireEvent.click(dialog().getByRole("button", { name: "Yes, I'm sure" }));
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith("/api/admin/cafes/5", { status: "SUSPENDED", plan: "BASIC" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    type("Plan", "PRO");
    fireEvent.click(dialog().getByRole("button", { name: "Yes, I'm sure" }));
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith("/api/admin/cafes/5", { status: "ACTIVE", plan: "PRO" }));
  });

  it("makes a new owner password only after confirming, and shows it once", async () => {
    await open();
    fireEvent.click(button("Make a new password"));
    expect(screen.getByRole("dialog")).toHaveTextContent("The old password stops working and every open session is signed out.");
    expect(api.post).not.toHaveBeenCalled();
    server["/api/admin/cafes/5/owner-access"] = { email: "m@mona.co", password: PASSWORD };
    fireEvent.click(dialog().getByRole("button", { name: "Yes, I'm sure" }));
    expect(await screen.findByText(PASSWORD)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/admin/cafes/5/owner-access", {});
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByText(PASSWORD)).toBeInTheDocument();
    fireEvent.click(button("Done"));
    expect(screen.queryByText(PASSWORD)).toBeNull();
  });

  it("creates the missing owner", async () => {
    server["/api/admin/cafes"] = [cafe({ hasOwner: false, ownerName: null, ownerEmail: null, phone: null })];
    await open();
    expect(screen.queryByRole("button", { name: "Make a new password" })).toBeNull();
    const create = () => fireEvent.click(button("Create the account"));
    create();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the owner name.");
    type("Owner name", "Ali");
    create();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email.");
    type("Email", "ali@nile.co");
    server["/api/admin/cafes/5/owner-access"] = { email: "ali@nile.co", password: PASSWORD };
    create();
    expect(await screen.findByText(PASSWORD)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/api/admin/cafes/5/owner-access", { ownerName: "Ali", email: "ali@nile.co" });
    // No phone, so nobody to send it to.
    expect(screen.queryByRole("link", { name: "Send on WhatsApp" })).toBeNull();
  });
});
