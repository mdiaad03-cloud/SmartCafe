import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import QrScannerModal from "../components/QrScannerModal/QrScannerModal";
import QrCodesPage from "../pages/QrCodesPage";
import Navbar from "../components/Navbar/Navbar";
import Layout from "../layouts/Layout";
import { CafeContext } from "../context/cafe";
import { I18nProvider } from "../i18n";
import { getTables, getTableQrCodes, startSessionByCode, startDemoSession } from "../services/tableService";
import { getCafe } from "../services/guestService";

vi.mock("../services/guestService", () => ({
  getCafe: vi.fn(),
}));

vi.mock("../services/tableService", () => ({
  getTables: vi.fn(),
  getTableQrCodes: vi.fn(),
  startSessionByCode: vi.fn(),
  startDemoSession: vi.fn(),
  rotateQr: vi.fn(),
}));
vi.mock("../components/Dashboard/context", () => ({
  useDashboard: () => ({ cafe: { slug: "demo", name: "Demo", nameAr: "ديمو" } }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.removeItem("smartcafe_lang");
  getCafe.mockResolvedValue({ slug: "demo", name: "Smart Cafe", nameAr: "سمارت كافيه" });
  Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
});

const scanAr = "الكود غلط أو اتغيّر. اطلب الكود الحالي من الكاشير.";

describe("dynamic table picker with 4-digit access code", () => {
  it("lists all 15 cafe tables, validates 4 digits, supports Arabic digits, and handles wrong code", async () => {
    const tables = Array.from({ length: 15 }, (_, i) => ({
      id: i + 1,
      number: i + 1,
      seats: 4,
      status: "AVAILABLE",
    }));
    getTables.mockResolvedValue(tables);
    const onSessionStarted = vi.fn();

    render(
      <I18nProvider>
        <QrScannerModal isOpen onClose={() => {}} onResult={() => {}} onSessionStarted={onSessionStarted} />
      </I18nProvider>
    );

    expect(await screen.findByRole("button", { name: "ترابيزة 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ترابيزة 15" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ترابيزة 12" }));
    const codeInput = await screen.findByLabelText("اكتب كود ترابيزة 12 (4 أرقام، اطلبه من الكاشير)");

    // Reject short code client-side
    fireEvent.change(codeInput, { target: { value: "12" } });
    fireEvent.submit(codeInput.closest("form"));
    expect(await screen.findByText("اكتب 4 أرقام صح.")).toBeInTheDocument();
    expect(startSessionByCode).not.toHaveBeenCalled();

    // Server rejects wrong code
    startSessionByCode.mockRejectedValueOnce({ response: { status: 403, data: { error: "wrong table code" } } });
    fireEvent.change(codeInput, { target: { value: "0000" } });
    fireEvent.submit(codeInput.closest("form"));
    expect(await screen.findByText(scanAr)).toBeInTheDocument();

    // The table has no open session yet
    startSessionByCode.mockRejectedValueOnce({ response: { status: 400, data: { error: "table is not open" } } });
    fireEvent.submit(codeInput.closest("form"));
    expect(await screen.findByText("الترابيزة لسه مش مفتوحة. اطلب من الكاشير يفتحها ويديك الكود.")).toBeInTheDocument();

    // Arabic-Indic digits normalized before sending
    const started = { id: 9, sessionToken: "tok-xyz", tableId: 12, tableNumber: 12, cafe: { slug: "demo" } };
    startSessionByCode.mockResolvedValueOnce(started);
    fireEvent.change(codeInput, { target: { value: "٤٨٢٩" } });
    fireEvent.submit(codeInput.closest("form"));
    await waitFor(() => expect(startSessionByCode).toHaveBeenLastCalledWith(12, "4829"));
    await waitFor(() => expect(onSessionStarted).toHaveBeenCalledWith(started));
  });

  it("prints no table code on QrCodesPage", async () => {
    getTableQrCodes.mockResolvedValue([
      { id: 1, number: 1, seats: 4, qrToken: "tok-12345678", accessCode: "4829" },
    ]);

    render(
      <I18nProvider>
        <MemoryRouter>
          <QrCodesPage />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(await screen.findByText("Scan with your camera and order from your seat")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("4829");
    expect(document.body).not.toHaveTextContent("كود الترابيزة");
  });

  it("links the demo logo back to home and shows the demo signup bar only on /c/demo", () => {
    const demoView = render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/c/demo"]}>
          <Layout session={null} cartCount={0} />
        </MemoryRouter>
      </I18nProvider>
    );
    expect(screen.getByText("دي نسخة تجريبية لمنيو الكافيه")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "الرئيسية" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "سجّل كافيهك مجانًا" })).toHaveAttribute("href", "/signup");
    expect(demoView.container.querySelector('header a[href="/"]')).not.toBeNull();
    demoView.unmount();

    const otherView = render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/c/other"]}>
          <CafeContext.Provider value={{ cafe: { slug: "other", name: "Other", nameAr: "كافيه تاني" }, missing: false, closed: false }}>
            <Navbar tableNumber={null} cartCount={0} />
          </CafeContext.Provider>
        </MemoryRouter>
      </I18nProvider>
    );
    expect(screen.queryByText("دي نسخة تجريبية لمنيو الكافيه")).toBeNull();
    expect(otherView.container.querySelector('header a[href="/menu"]')).not.toBeNull();
  });

  it("starts demo Table 1 with one click from the demo bar and scanner modal", async () => {
    const demoStarted = { id: 1, sessionToken: "demo-tok", tableId: 1, tableNumber: 1, cafe: { slug: "demo" } };
    startDemoSession.mockResolvedValueOnce(demoStarted);
    const onSaveSession = vi.fn();

    const view = render(
      <I18nProvider>
        <MemoryRouter initialEntries={["/c/demo"]}>
          <Layout session={null} cartCount={0} onSaveSession={onSaveSession} />
        </MemoryRouter>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "جرّب الطلب من ترابيزة 1" }));
    await waitFor(() => expect(startDemoSession).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onSaveSession).toHaveBeenCalledWith(expect.objectContaining({
      sessionToken: "demo-tok",
      tableNumber: 1,
    })));
    view.unmount();

    getTables.mockResolvedValue([]);
    const onStartDemo = vi.fn();
    render(
      <I18nProvider>
        <QrScannerModal isOpen onClose={() => {}} onResult={() => {}} onStartDemo={onStartDemo} />
      </I18nProvider>
    );
    fireEvent.click(await screen.findByRole("button", { name: "افتح ترابيزة 1 للتجربة ←" }));
    expect(onStartDemo).toHaveBeenCalledTimes(1);
  });
});
