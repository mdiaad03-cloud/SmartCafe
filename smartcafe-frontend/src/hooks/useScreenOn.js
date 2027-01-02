import { useEffect } from "react";

// Keeps the screen on while the page is open, so a phone at the bar goes on ringing.
export function useScreenOn() {
  useEffect(() => {
    let lock = null;
    let pending = false;
    let left = false;

    async function acquire() {
      if (pending || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      pending = true;
      try {
        lock = (await navigator.wakeLock?.request("screen")) || null;
        if (left) await lock?.release();
      } catch {
        // No support, or refused (low battery): the page works without it.
      }
      pending = false;
    }

    // The browser drops the lock when the page is hidden.
    document.addEventListener("visibilitychange", acquire);
    acquire();
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
    };
  }, []);
}
