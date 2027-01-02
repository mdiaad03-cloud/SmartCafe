import { describe, it, expect, vi, afterEach } from "vitest";
import { render, act } from "@testing-library/react";

import DashboardPage from "../pages/DashboardPage";
import { DashboardContext } from "../components/Dashboard/context";
import { I18nProvider } from "../i18n";

const sentinel = () => {
  const lock = { released: false };
  lock.release = vi.fn(async () => {
    lock.released = true;
  });
  return lock;
};
const provide = (request) => Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
const open = () =>
  render(
    <I18nProvider>
      <DashboardContext.Provider value={{ orders: [], loading: true, failed: false }}>
        <DashboardPage />
      </DashboardContext.Provider>
    </I18nProvider>
  );
const returnToTab = () => act(async () => document.dispatchEvent(new Event("visibilitychange")));

afterEach(() => {
  delete navigator.wakeLock;
});

describe("screen stays on while the orders page is open", () => {
  it("takes one lock, takes it again after the browser drops it, and releases on leaving", async () => {
    const locks = [sentinel(), sentinel()];
    const request = vi.fn().mockResolvedValueOnce(locks[0]).mockResolvedValueOnce(locks[1]);
    provide(request);
    const page = open();
    await returnToTab();
    expect(request.mock.calls).toEqual([["screen"]]);
    locks[0].released = true;
    await returnToTab();
    expect(request).toHaveBeenCalledTimes(2);
    page.unmount();
    expect(locks[1].release).toHaveBeenCalled();
    await returnToTab();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("releases a lock that arrives after leaving", async () => {
    let give;
    provide(vi.fn(() => new Promise((resolve) => (give = resolve))));
    open().unmount();
    const lock = sentinel();
    await act(async () => give(lock));
    expect(lock.released).toBe(true);
  });

  it("does not break without the API or when refused", async () => {
    expect(() => open().unmount()).not.toThrow();
    const request = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    provide(request);
    const page = open();
    await act(async () => {});
    await returnToTab();
    expect(request).toHaveBeenCalledTimes(2);
    page.unmount();
  });
});
