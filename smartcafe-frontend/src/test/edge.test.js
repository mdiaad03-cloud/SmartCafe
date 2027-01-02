import { afterEach, expect, it, vi } from "vitest";
import edge from "../../edge.js";

const base = "https://cafe.example";
afterEach(() => vi.unstubAllGlobals());

it("serves QR deep links through the single-page application", async () => {
  const request = new Request(base + "/table/123");
  const assets = { fetch: vi.fn(() => new Response("app")) };
  expect(await (await edge.fetch(request, { ASSETS: assets })).text()).toBe("app");
  expect(assets.fetch).toHaveBeenCalledWith(request);
});

it("forwards guest context only to the fixed API and blocks caching", async () => {
  const proxy = vi.fn(async () => new Response("{}", { headers: { "set-cookie": "secret" } }));
  vi.stubGlobal("fetch", proxy);
  const result = await edge.fetch(new Request(base + "/api/cart?quantity=1", {
    method: "POST", body: "{}", headers: { origin: base, "X-Cafe": "shop", "X-Session-Token": "session", Cookie: "private" },
  }));
  const [url, options] = proxy.mock.calls[0];
  expect(url).toBe("https://smartcafe-api.onrender.com/api/cart?quantity=1");
  expect(options.headers.get("x-cafe")).toBe("shop");
  expect(options.headers.get("x-session-token")).toBe("session");
  expect(options.headers.has("cookie")).toBe(false);
  expect(result.headers.has("set-cookie")).toBe(false);
  expect(result.headers.get("cache-control")).toContain("no-store");
  expect(result.headers.get("x-content-type-options")).toBe("nosniff");
  expect(result.headers.get("x-frame-options")).toBe("DENY");
  expect(result.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
});

it("rejects foreign origins and never follows upstream redirects", async () => {
  const proxy = vi.fn(async () => Response.redirect("https://other.example"));
  vi.stubGlobal("fetch", proxy);
  const url = base + "/api/orders";
  expect((await edge.fetch(new Request(url, { headers: { origin: "https://foreign.example" } }))).status).toBe(403);
  expect(proxy).not.toHaveBeenCalled();
  expect((await edge.fetch(new Request(url))).status).toBe(502);
  expect(proxy.mock.calls[0][1].redirect).toBe("manual");
});

it("returns 503 with security headers when upstream rejects", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => {
    throw new Error("network down");
  }));
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const result = await edge.fetch(new Request(base + "/api/cafe"));
    expect(result.status).toBe(503);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.get("x-frame-options")).toBe("DENY");
    expect(result.headers.get("x-content-type-options")).toBe("nosniff");
    expect(result.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(errSpy).toHaveBeenCalled();
  } finally {
    errSpy.mockRestore();
  }
});

it("blocks disallowed HTTP methods and oversized request bodies before hitting upstream", async () => {
  const proxy = vi.fn();
  vi.stubGlobal("fetch", proxy);
  expect((await edge.fetch(new Request(base + "/api/cafe", { method: "PATCH" }))).status).toBe(405);
  expect((await edge.fetch(new Request(base + "/api/orders", {
    method: "POST",
    headers: { origin: base, "content-length": "3000000" },
  }))).status).toBe(413);
  expect(proxy).not.toHaveBeenCalled();
});

it("forwards X-Edge-Secret and X-Real-Client-IP only when configured", async () => {
  const proxy = vi.fn(async () => new Response("{}"));
  vi.stubGlobal("fetch", proxy);
  const req = () => new Request(base + "/api/cafe", {
    headers: { "cf-connecting-ip": "197.42.10.20" },
  });
  await edge.fetch(req(), { EDGE_SECRET: "shared-secret" });
  expect(proxy.mock.calls[0][1].headers.get("x-edge-secret")).toBe("shared-secret");
  expect(proxy.mock.calls[0][1].headers.get("x-real-client-ip")).toBe("197.42.10.20");

  await edge.fetch(req(), {});
  expect(proxy.mock.calls[1][1].headers.has("x-edge-secret")).toBe(false);
  expect(proxy.mock.calls[1][1].headers.has("x-real-client-ip")).toBe(false);
});

it("scheduled keep-alive pings demo cafe via ctx.waitUntil without throwing", async () => {
  const cancel = vi.fn(async () => {});
  const proxy = vi.fn(async () => ({ ok: true, status: 200, body: { cancel } }));
  vi.stubGlobal("fetch", proxy);
  const tasks = [];
  await edge.scheduled({}, {}, { waitUntil: (p) => tasks.push(p) });
  await Promise.all(tasks);
  expect(proxy).toHaveBeenCalledTimes(1);
  expect(proxy.mock.calls[0][0]).toBe("https://smartcafe-api.onrender.com/api/cafe");
  expect(proxy.mock.calls[0][1].headers["x-cafe"]).toBe("demo");
  expect(cancel).toHaveBeenCalledTimes(1);

  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("timeout"); }));
  try {
    const tasks2 = [];
    await edge.scheduled({}, {}, { waitUntil: (p) => tasks2.push(p) });
    await expect(Promise.all(tasks2)).resolves.toBeDefined();
    expect(errSpy).toHaveBeenCalled();
  } finally {
    errSpy.mockRestore();
  }
});

