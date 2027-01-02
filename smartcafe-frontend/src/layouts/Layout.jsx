import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import PageLoading from "../components/PageLoading/PageLoading";
import { CafeProvider } from "../context/CafeProvider";
import { useCafe } from "../context/cafe";
import { useI18n } from "../i18n";
import { startDemoSession } from "../services/tableService";
import { readableAccent } from "../utils/contrast";
const QrScannerModal = lazy(() => import("../components/QrScannerModal/QrScannerModal"));

function GuestShell({ tableNumber, cartCount, onSaveSession }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isDemoPreview = /^\/c\/demo(\/|$)/.test(pathname);
  const { cafe, closed } = useCafe();
  const isDemoCafe = isDemoPreview || cafe?.slug === "demo";
  const { t, itemName } = useI18n();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState(false);
  const accent = readableAccent(cafe?.accentColor);
  const title = cafe ? itemName(cafe) : "";

  useEffect(() => {
    if (!title) {
      return;
    }
    document.title = title;
    return () => {
      document.title = t("doc.title");
    };
  }, [title, t]);

  function handleScanResult(token) {
    setScannerOpen(false);
    navigate(`/table/${token}`);
  }

  function handleSessionStarted(started) {
    onSaveSession?.({
      sessionId: started.id,
      sessionToken: started.sessionToken,
      tableId: started.tableId,
      tableNumber: started.tableNumber,
      cafe: started.cafe,
    });
    setScannerOpen(false);
    navigate("/menu");
  }

  async function handleStartDemo() {
    setDemoBusy(true);
    setDemoError(false);
    try {
      const started = await startDemoSession();
      handleSessionStarted(started);
    } catch {
      setDemoError(true);
    } finally {
      setDemoBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream" style={accent ? { "--color-coral": accent } : undefined}>
      {isDemoCafe && (
        <div className="bg-ink text-white text-xs">
          <div className="container max-md:!px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white/90">{t("demo.bar")}</span>
            <div className="flex flex-wrap items-center gap-2">
              {isDemoPreview && !closed && (
                <button
                  type="button"
                  onClick={handleStartDemo}
                  disabled={demoBusy}
                  className="inline-flex items-center min-h-[36px] rounded-full bg-brand px-3.5 font-bold text-ink cursor-pointer disabled:opacity-60"
                >
                  {t(demoBusy ? "demo.opening" : "demo.tryTable")}
                </button>
              )}
              <Link to="/" className="inline-flex items-center min-h-[36px] rounded-full border border-white/25 px-3 font-semibold text-white hover:bg-white/10">
                {t("demo.home")}
              </Link>
              <Link to="/signup" className="inline-flex items-center min-h-[36px] rounded-full bg-coral px-3.5 font-bold text-white">
                {t("demo.signup")}
              </Link>
            </div>
          </div>
          {demoError && (
            <p role="alert" className="container max-md:!px-4 pb-2 text-xs text-brand">
              {t("demo.tryError")}
            </p>
          )}
        </div>
      )}
      <Navbar tableNumber={tableNumber} cartCount={cartCount} onScanClick={() => setScannerOpen(true)} />
      {closed && (
        <div className="container mt-1 mb-2">
          <p role="alert" className="rounded-2xl bg-peach px-4 py-3 text-sm font-semibold text-ink text-center">
            {t("closed.banner")}
          </p>
        </div>
      )}
      <main className="flex-1">
        <Outlet context={{ onStartDemo: isDemoPreview ? handleStartDemo : undefined, demoBusy, demoError }} />
      </main>
      <Footer />
      {scannerOpen && (
        <Suspense fallback={<PageLoading className="fixed inset-x-4 bottom-24 z-50 rounded-2xl bg-white border border-line py-4" />}>
          <QrScannerModal
            isOpen
            onClose={() => setScannerOpen(false)}
            onResult={handleScanResult}
            onSessionStarted={handleSessionStarted}
            onStartDemo={isDemoCafe ? handleStartDemo : undefined}
          />
        </Suspense>
      )}
    </div>
  );
}

// The guest pages: the cafe's own branding, cart and table.
function Layout({ session, cartCount, onSaveSession }) {
  return (
    <CafeProvider session={session}>
      <GuestShell tableNumber={session ? session.tableNumber : null} cartCount={cartCount} onSaveSession={onSaveSession} />
    </CafeProvider>
  );
}

export default Layout;
