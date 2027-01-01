const KEY = "smartcafe_chunk_reload";
// A start that lives this long counts as successful.
const HEALTHY_MS = 30000;

// A tab left open across a deploy asks for chunk files that are gone.
// Reload once to get the new ones; the guard stops a reload loop.
export function installChunkReload(target = window) {
  target.addEventListener("vite:preloadError", (event) => {
    try {
      if (sessionStorage.getItem(KEY)) return;
      sessionStorage.setItem(KEY, "1");
    } catch {
      // Without storage a loop can not be ruled out, so leave the error alone.
      return;
    }
    event.preventDefault();
    target.location.reload();
  });
  setTimeout(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was stored.
    }
  }, HEALTHY_MS);
}
