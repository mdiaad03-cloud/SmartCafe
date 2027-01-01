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
import { I18nProvider } from "./i18n";

const QrCodesPage = lazy(() => import("./pages/QrCodesPage"));
const MenuAdminPage = lazy(() => import("./pages/MenuAdminPage"));

const STORAGE_KEY = "smartcafe_session";
const NAME_KEY = "smartcafe_name";

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    // A session saved without a token is stale: the backend would reject it.
    return stored && stored.sessionToken ? stored : null;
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

  function handleClearSession() {
    setSession(null);
    localStorage.removeItem(STORAGE_KEY);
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
      onClearSession={handleClearSession}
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
    <I18nProvider>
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
          <Route path="/dashboard/menu" element={<AdminRoute><Suspense fallback={null}><MenuAdminPage /></Suspense></AdminRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </I18nProvider>
  );
}

export default App;
