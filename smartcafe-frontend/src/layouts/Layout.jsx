import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import QrScannerModal from "../components/QrScannerModal/QrScannerModal";

function Layout({ tableNumber, cartCount }) {
  const navigate = useNavigate();
  const [scannerOpen, setScannerOpen] = useState(false);

  function handleScanResult(token) {
    setScannerOpen(false);
    navigate(`/table/${token}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <Navbar tableNumber={tableNumber} cartCount={cartCount} onScanClick={() => setScannerOpen(true)} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <QrScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} onResult={handleScanResult} />
    </div>
  );
}

export default Layout;
