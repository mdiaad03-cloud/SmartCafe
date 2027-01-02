import { lazy, Suspense, useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import PageLoading from "../components/PageLoading/PageLoading";
import { CafeProvider } from "../context/CafeProvider";
import { useCafe } from "../context/cafe";
import { useI18n } from "../i18n";
import { readableAccent } from "../utils/contrast";
const QrScannerModal = lazy(() => import("../components/QrScannerModal/QrScannerModal"));

function GuestShell({ tableNumber, cartCount, onSaveSession }) {
  const navigate = useNavigate();
  const { cafe, closed } = useCafe();
  const { t, itemName } = useI18n();
  const [scannerOpen, setScannerOpen] = useState(false);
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

  return (
    <div className="min-h-screen flex flex-col bg-cream" style={accent ? { "--color-coral": accent } : undefined}>
      <Navbar tableNumber={tableNumber} cartCount={cartCount} onScanClick={() => setScannerOpen(true)} />
      {closed && (
        <div className="container mt-1 mb-2">
          <p role="alert" className="rounded-2xl bg-peach px-4 py-3 text-sm font-semibold text-ink text-center">
            {t("closed.banner")}
          </p>
        </div>
      )}
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {scannerOpen && (
        <Suspense fallback={<PageLoading className="fixed inset-x-4 bottom-24 z-50 rounded-2xl bg-white border border-line py-4" />}>
          <QrScannerModal isOpen onClose={() => setScannerOpen(false)} onResult={handleScanResult} onSessionStarted={handleSessionStarted} />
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
