import { afterEach, expect, test, vi } from "vitest";
import api, { CAFE_CLOSED_EVENT } from "../services/api";

// Echoes the request headers back instead of going to the network.
const echo = async (config) => ({ data: config.headers, status: 200, statusText: "OK", headers: {}, config });
const sentFrom = async (path) => {
  window.history.pushState({}, "", path);
  const { data } = await api.get("/api/x", { adapter: echo });
  return [data.Authorization, data["X-Session-Token"], data["X-Cafe"]];
};
const fail = (status) => async (config) => {
  throw Object.assign(new Error(String(status)), { response: { status }, config });
};
const save = (session) => localStorage.setItem("smartcafe_session", JSON.stringify(session));

afterEach(() => {
  window.history.pushState({}, "", "/");
});

test("sends a session token only when the stored session has one", async () => {
  expect(await sentFrom("/menu")).toEqual([undefined, undefined, undefined]);
  localStorage.setItem("smartcafe_session", "{broken");
  expect((await sentFrom("/menu"))[1]).toBeUndefined();
  save({ sessionId: 1 });
  expect((await sentFrom("/menu"))[1]).toBeUndefined();
  save({ sessionToken: "secret" });
  expect((await sentFrom("/menu"))[1]).toBe("secret");
});

test("staff pages send only Authorization, guest pages never do", async () => {
  localStorage.setItem("smartcafe_token", "staff");
  save({ sessionToken: "secret", cafe: { slug: "demo" } });
  for (const path of ["/dashboard", "/dashboard/menu", "/super"]) {
    expect(await sentFrom(path)).toEqual(["Bearer staff", undefined, undefined]);
  }
  for (const path of ["/", "/menu", "/bill", "/superb", "/table/abc"]) {
    expect(await sentFrom(path)).toEqual([undefined, "secret", "demo"]);
  }
});

test("takes the cafe from the URL, then the session, then the last one seen", async () => {
  localStorage.setItem("smartcafe_cafe_slug", "older");
  expect((await sentFrom("/menu"))[2]).toBe("older");
  save({ sessionToken: "secret", cafe: { slug: "demo" } });
  expect((await sentFrom("/menu"))[2]).toBe("demo");
  expect(await sentFrom("/c/demo/booking")).toEqual([undefined, "secret", "demo"]);
  // Another cafe's page must not carry this table's session: the backend would answer for its cafe.
  expect(await sentFrom("/c/other")).toEqual([undefined, undefined, "other"]);
});

test("a 401 on a staff page logs out and goes to /login, a guest 401 does not", async () => {
  localStorage.setItem("smartcafe_token", "staff");
  const assign = vi.fn();
  const original = window.location;
  const at = (pathname) =>
    Object.defineProperty(window, "location", { configurable: true, value: { pathname, assign } });
  try {
    at("/menu");
    await expect(api.get("/api/x", { adapter: fail(401) })).rejects.toThrow();
    expect(localStorage.getItem("smartcafe_token")).toBe("staff");
    at("/dashboard");
    await expect(api.get("/api/x", { adapter: fail(401) })).rejects.toThrow();
    expect(localStorage.getItem("smartcafe_token")).toBeNull();
    expect(assign).toHaveBeenCalledWith("/login");
  } finally {
    Object.defineProperty(window, "location", { configurable: true, value: original });
  }
});

test("announces a 423", async () => {
  const listener = vi.fn();
  window.addEventListener(CAFE_CLOSED_EVENT, listener);
  await expect(api.post("/api/cart/items", {}, { adapter: fail(423) })).rejects.toThrow();
  window.removeEventListener(CAFE_CLOSED_EVENT, listener);
  expect(listener).toHaveBeenCalledTimes(1);
});
