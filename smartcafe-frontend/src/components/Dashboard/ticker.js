export function startTicker(callback, ms) {
  if (typeof Worker === "function") {
    const worker = new Worker(new URL("./tick.worker.js", import.meta.url), { type: "module", name: String(ms) });
    worker.onmessage = callback;
    return () => worker.terminate();
  }
  const timer = setInterval(callback, ms);
  return () => clearInterval(timer);
}
