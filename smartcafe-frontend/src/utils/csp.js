// The Content-Security-Policy of the built site. `apiUrl` is VITE_API_BASE_URL.
export function buildCsp(apiUrl) {
  let api = "";
  try {
    api = apiUrl ? ` ${new URL(apiUrl).origin}` : "";
  } catch {
    // A relative base is the same origin, already allowed by 'self'.
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    `img-src 'self' data: blob: https:${api}`,
    `connect-src 'self'${api}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

// Build only: the dev server needs inline scripts for hot reload.
export function cspPlugin(apiUrl) {
  return {
    name: "smartcafe-csp",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: buildCsp(apiUrl) },
        injectTo: "head-prepend",
      },
      ...(apiUrl && /^https?:\/\//.test(apiUrl) ? [{
        tag: "link",
        attrs: { rel: "preconnect", href: new URL(apiUrl).origin, crossorigin: "" },
        injectTo: "head",
      }] : []),
    ],
  };
}
