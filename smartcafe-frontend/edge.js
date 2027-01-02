// Fixed upstream only. Never send session tokens to a redirect or cache a guest's data.
const upstream = "https://smartcafe-api.onrender.com";
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"]);
const MAX_BODY_BYTES = 2_097_152;
const failure = (status) => Response.json({ error: "Request unavailable" }, {
  status,
  headers: {
    "Cache-Control": "no-store",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
  },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!ALLOWED_METHODS.has(request.method)) return failure(405);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return failure(403);
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return failure(413);
    const headers = new Headers();
    for (const field of ["accept", "content-type", "authorization", "x-session-token", "x-cafe"]) {
      const value = request.headers.get(field);
      if (value) headers.set(field, value);
    }
    if (env?.EDGE_SECRET) {
      const clientIp = request.headers.get("cf-connecting-ip");
      if (clientIp) {
        headers.set("x-edge-secret", env.EDGE_SECRET);
        headers.set("x-real-client-ip", clientIp);
      }
    }
    try {
      const response = await fetch(upstream + url.pathname + url.search, {
        method: request.method,
        headers,
        body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      });
      if (response.status >= 300 && response.status < 400) {
        console.error(JSON.stringify({ event: "upstream_redirect", path: url.pathname, upstreamStatus: response.status }));
        return failure(502);
      }
      const result = new Response(response.body, response);
      result.headers.delete("set-cookie");
      result.headers.delete("access-control-allow-origin");
      result.headers.set("cache-control", "private, no-store");
      result.headers.set("x-content-type-options", "nosniff");
      result.headers.set("x-frame-options", "DENY");
      result.headers.set("referrer-policy", "strict-origin-when-cross-origin");
      return result;
    } catch (err) {
      console.error(JSON.stringify({ event: "upstream_error", path: url.pathname, message: err instanceof Error ? err.message : "unknown" }));
      return failure(503);
    }
  },
  async scheduled(_event, _env, ctx) {
    const ping = fetch(upstream + "/api/cafe", {
      headers: { "x-cafe": "demo" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
      .then(async (res) => {
        if (!res.ok) {
          console.error(JSON.stringify({ event: "keepalive_non_ok", status: res.status }));
        }
        await res.body?.cancel();
      })
      .catch((err) => {
        console.error(JSON.stringify({ event: "keepalive_error", message: err instanceof Error ? err.message : "unknown" }));
      });
    ctx.waitUntil(ping);
  },
};
