// Uploaded photos and logos are served by the backend, which may be on another origin.
export function assetUrl(path) {
  if (!path || !path.startsWith("/api/")) {
    return path || "";
  }
  return `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "")}${path}`;
}
