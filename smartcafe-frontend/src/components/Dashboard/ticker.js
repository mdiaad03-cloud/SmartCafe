export function startTicker(callback, ms) {
  if (typeof Worker === "function") {
    const worker = new Worker(new URL("./tick.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = callback;
    worker.postMessage(ms);
    return () => worker.terminate();
  }
  const timer = setInterval(callback, ms);
  return () => clearInterval(timer);
}
