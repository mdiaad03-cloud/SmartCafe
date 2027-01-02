// Fixed upstream only. Never send session tokens to a redirect or cache a guest's data.
const upstream = "https://smartcafe-api.onrender.com";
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
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return failure(403);
    const headers = new Headers();
    for (const field of ["accept", "content-type", "authorization", "x-session-token", "x-cafe"]) {
      const value = request.headers.get(field);
      if (value) headers.set(field, value);
    }
    try {
      const response = await fetch(upstream + url.pathname + url.search, {
        method: request.method, headers, body: request.body, redirect: "manual",
        cache: "no-store", signal: AbortSignal.timeout(30000),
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
};
