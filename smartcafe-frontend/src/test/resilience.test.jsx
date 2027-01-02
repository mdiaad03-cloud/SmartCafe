import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import ErrorBoundary from "../components/ErrorBoundary/ErrorBoundary";
import { I18nProvider } from "../i18n";
import { readStoredSession, storeSession } from "../utils/guestSession";
import { logout, saveAuth } from "../services/authService";
import SettingsPage from "../pages/SettingsPage";
import { getSettings } from "../services/settingsService";

vi.mock("../services/settingsService", () => ({ getSettings: vi.fn(), saveSettings: vi.fn(), getCafe: vi.fn() }));
vi.mock("../services/menuAdminService", () => ({ uploadImage: vi.fn() }));
vi.mock("../components/Dashboard/context", () => ({ useDashboard: () => ({ reloadCafe: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function Boom() {
  throw new Error("boom");
}

describe("resilience", () => {
  it("ErrorBoundary catches crashes and shows Arabic + English recovery UI", () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      );
      expect(screen.getByRole("alert")).toHaveTextContent("حصل خطأ غير متوقع");
      expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
      expect(screen.getByRole("button", { name: /Reload/ })).toBeInTheDocument();
    } finally {
      errSpy.mockRestore();
    }
  });

  it("handles throwing localStorage gracefully across storage helpers and I18nProvider", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    expect(readStoredSession()).toBeNull();
    expect(() => storeSession({ sessionToken: "abc", cafe: { slug: "demo" } })).not.toThrow();
    expect(() => saveAuth({ token: "t", role: "ADMIN", email: "a@b.com", name: "Owner" })).not.toThrow();
    expect(() => logout()).not.toThrow();

    render(
      <I18nProvider>
        <p>ready</p>
      </I18nProvider>
    );
    expect(screen.getByText("ready")).toBeInTheDocument();
  });

  it("SettingsPage renders subscription and renewal card when plan data is present", async () => {
    localStorage.removeItem("smartcafe_lang");
    localStorage.setItem("smartcafe_token", `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 3600 }))}.s`);
    localStorage.setItem("smartcafe_role", "ADMIN");
    getSettings.mockResolvedValue({
      slug: "roast",
      name: "Roast Lab",
      nameAr: "روست لاب",
      serviceRate: 0.12,
      bookingEnabled: true,
      plan: "PRO",
      trial: true,
      active: true,
      status: "ACTIVE",
      paidUntil: "2027-01-16",
      daysLeft: 14,
    });

    render(
      <I18nProvider>
        <SettingsPage />
      </I18nProvider>
    );

    const card = await screen.findByRole("region", { name: "الاشتراك والتجديد" });
    expect(card).toHaveTextContent("برو");
    expect(card).toHaveTextContent("تجربة");
    expect(card).toHaveTextContent("2027-01-16");
    expect(card).toHaveTextContent("01068646465");
    expect(card).toHaveTextContent("إنستاباي");
  });
});
