import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./layouts/Layout";
import MenuPage from "./pages/MenuPage";
import OrderPage from "./pages/OrderPage";
import BookingPage from "./pages/BookingPage";
import DashboardPage from "./pages/DashboardPage";

import NotFoundPage from "./pages/NotFoundPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminRoute from "./components/AdminRoute/AdminRoute";

const QrCodesPage = lazy(() => import("./pages/QrCodesPage"));

const STORAGE_KEY = "smartcafe_session";
const NAME_KEY = "smartcafe_name";

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [customerName, setCustomerName] = useState(
    () => localStorage.getItem(NAME_KEY) || ""
  );
  const [cartCount, setCartCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  function handleSaveSession(nextSession) {
    setSession(nextSession);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
  }

  function handleSaveCustomerName(name) {
    const trimmed = name.trim();
    setCustomerName(trimmed);
    localStorage.setItem(NAME_KEY, trimmed);
  }

  const tableNumber = session ? session.tableNumber : null;

  const menuPage = (
    <MenuPage
      session={session}
      onSaveSession={handleSaveSession}
      customerName={customerName}
      onSaveCustomerName={handleSaveCustomerName}
      onCartCountChange={setCartCount}
      activeCategory={activeCategory}
      onSelectCategory={setActiveCategory}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    />
  );

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout tableNumber={tableNumber} cartCount={cartCount} />}>
          <Route path="/" element={menuPage} />
          <Route path="/table/:qrToken" element={menuPage} />
          <Route path="/order/:orderId" element={<OrderPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/dashboard" element={<AdminRoute><DashboardPage /></AdminRoute>} />
          <Route path="/dashboard/qr" element={<AdminRoute><Suspense fallback={null}><QrCodesPage /></Suspense></AdminRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
