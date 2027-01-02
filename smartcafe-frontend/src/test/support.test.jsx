import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes } from "react-router-dom";

import api from "../services/api";
import ownerRoutes from "../routes/ownerRoutes";
import { I18nProvider } from "../i18n";
import { isSupport, leaveSupport, login, logout, startSupport } from "../services/authService";

const token = (name, exp = Date.now() / 1000 + 3600) => `h.${btoa(JSON.stringify({ exp }))}.${name}`;
const KEYS = ["smartcafe_token", "smartcafe_role", "smartcafe_email", "smartcafe_user_name", "smartcafe_staff_cafe"];
const BACKUP = "smartcafe_platform_session";
const snapshot = () => Object.fromEntries(KEYS.map((key) => [key, localStorage.getItem(key)]));
const cafe = (patch) => ({ id: 5, slug: "mona", name: "Mona Cafe", nameAr: "كافيه منى", status: "ACTIVE", plan: "BASIC", active: true, daysLeft: 12, hasOwner: true, createdAt: "2026-12-01T09:00:00", ...patch });
const view = (name = "support", patch) => ({ token: token(name), email: "support@x.co", name: "Smart Cafe", role: "ADMIN", cafe: cafe(patch) });
const httpError = (status, error) => Object.assign(new Error(error), { response: { status, data: { error } } });

let server;
let owner;
const realAdapter = api.defaults.adapter;
// Every request goes through the real interceptors.
const adapter = async (config) => {
  const key = `${config.method} ${config.url}`;
  const answer = key in server ? server[key] : [];
  if (answer instanceof Error) throw Object.assign(answer, { config });
  return { data: answer, status: 200, headers: {}, config };
};

const show = (path) =>
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{ownerRoutes}</Routes>
      </MemoryRouter>
    </I18nProvider>
  );
const button = (name) => screen.findByRole("button", { name });
const ENTER = "Open the cafe's dashboard";

beforeEach(() => {
  api.defaults.adapter = adapter;
  const values = [token("owner"), "SUPER_ADMIN", "me@platform.co", "Mohamed", JSON.stringify(cafe({ id: 1, name: "Platform" }))];
  KEYS.forEach((key, i) => localStorage.setItem(key, values[i]));
  owner = snapshot();
  server = {
    "get /api/admin/overview": {},
    "get /api/admin/cafes": [cafe()],
    "get /api/admin/cafes/5/activity": {},
    "get /api/admin/cafes/1/activity": {},
    "post /api/admin/cafes/5/support": view(),
    "get /api/auth/me": { email: "support@x.co", name: "Smart Cafe", role: "ADMIN", cafe: cafe() },
    "get /api/cafe": cafe(),
    "get /api/admin/settings": { name: "Mona", slug: "mona" },
  };
});

afterEach(() => {
  api.defaults.adapter = realAdapter;
});

describe("entering a cafe for support", () => {
  it("keeps the owner's sign-in, shows the bar, and gives it back", async () => {
    show("/super/cafes/5");
    fireEvent.click(await button(ENTER));
    expect(await screen.findByText("You're in Mona Cafe's dashboard as support. Changes show for them right away.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByText(/Support$/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(BACKUP))).toEqual(owner);
    expect(localStorage.getItem("smartcafe_role")).toBe("ADMIN");
    fireEvent.click(await button("Back to my panel"));
    await waitFor(() => expect(screen.queryByText(/as support/)).toBeNull());
    expect(snapshot()).toEqual(owner);
    expect(localStorage.getItem(BACKUP)).toBeNull();
  });

  it("changes nothing when the entry fails", async () => {
    server["post /api/admin/cafes/5/support"] = httpError(500, "something went wrong");
    show("/super/cafes/5");
    fireEvent.click(await button(ENTER));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(await button(ENTER)).toBeEnabled();
    expect(snapshot()).toEqual(owner);
    expect(isSupport()).toBe(false);
  });

  it("offers nothing for the demo cafe", async () => {
    server["get /api/admin/cafes"] = [cafe({ id: 1 })];
    show("/super/cafes/1");
    await screen.findByRole("heading", { level: 1, name: "Mona Cafe" });
    expect(screen.queryByRole("button", { name: ENTER })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Support visits" })).toBeNull();
  });

  it.each([
    ["the visits in Cairo time", [{ id: 2, email: "me@platform.co", createdAt: "2027-01-02T10:05:00" }], "02/01/2027 12:05"],
    ["no visits", [], "No visits yet."],
    ["a failed list", httpError(500, "x"), "Could not load the data."],
  ])("shows %s", async (_, answer, shown) => {
    server["get /api/admin/cafes/5/support"] = answer;
    show("/super/cafes/5");
    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.getByText("Every visit is recorded here.")).toBeInTheDocument();
  });
});

describe("inside a cafe", () => {
  it("never locks support out, and hides the password form", async () => {
    const suspended = { status: "SUSPENDED", active: false };
    server["get /api/auth/me"] = { role: "ADMIN", email: "support@x.co", cafe: cafe(suspended) };
    startSupport(view("support", suspended));
    show("/dashboard/settings");
    expect(await screen.findByRole("heading", { name: "Place details" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Change password" })).toBeNull();
  });

  it("shows an ordinary owner no bar, and the password form", async () => {
    localStorage.setItem("smartcafe_role", "ADMIN");
    show("/dashboard/settings");
    expect(await screen.findByRole("heading", { name: "Change password" })).toBeInTheDocument();
    expect(screen.queryByText(/as support/)).toBeNull();
  });

  it("goes back to the platform page when the support token has run out", async () => {
    startSupport(view());
    localStorage.setItem("smartcafe_token", token("old", 1));
    show("/dashboard");
    await waitFor(() => expect(snapshot()).toEqual(owner));
    expect(await screen.findByText("Hello, Mohamed")).toBeInTheDocument();
  });
});

describe("the stored sign-ins", () => {
  it("keeps the owner's backup through a second entry", () => {
    startSupport(view("one"));
    startSupport(view("two", { id: 6 }));
    leaveSupport();
    expect(snapshot()).toEqual(owner);
  });

  it("is cleared by logout and by a new login", async () => {
    startSupport(view());
    logout();
    expect([...KEYS, BACKUP].map((key) => localStorage.getItem(key))).toEqual(Array(6).fill(null));
    localStorage.setItem(BACKUP, "{}");
    server["post /api/auth/login"] = view("fresh");
    await login("a@b.co", "irrelevant");
    expect(isSupport()).toBe(false);
  });

  it("signs out when the backup is broken", () => {
    startSupport(view());
    localStorage.setItem(BACKUP, "{oops");
    leaveSupport();
    expect(localStorage.getItem("smartcafe_token")).toBeNull();
    expect(isSupport()).toBe(false);
  });

  it("returns to /super on a 401 in support, ignores late ones, then goes to login", async () => {
    const original = window.location;
    const assign = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { pathname: "/dashboard", assign } });
    try {
      server["get /api/x"] = httpError(401, "not signed in");
      startSupport(view());
      // Two requests leave with the support token; the second answers after the restore.
      await Promise.allSettled([api.get("/api/x"), api.get("/api/x")]);
      expect(assign.mock.calls).toEqual([["/super"]]);
      expect(snapshot()).toEqual(owner);
      await expect(api.get("/api/x")).rejects.toThrow();
      expect(assign).toHaveBeenLastCalledWith("/login");
      expect(localStorage.getItem("smartcafe_token")).toBeNull();
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });
});
