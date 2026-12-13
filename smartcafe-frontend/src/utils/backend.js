// True when the backend could not answer because the endpoint is missing
// (404/405) or the server is unreachable. Callers use this to fall back to
// a browser-only demo mode instead of breaking the page.
export function isBackendUnavailable(err) {
  if (!err || !err.response) {
    return true;
  }
  return err.response.status === 404 || err.response.status === 405;
}
