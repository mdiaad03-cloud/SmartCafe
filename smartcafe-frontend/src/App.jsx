import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./layouts/Layout";
import SiteLayout from "./layouts/SiteLayout";
import MenuPage from "./pages/MenuPage";
import OrderPage from "./pages/OrderPage";
import BillPage from "./pages/BillPage";
import BookingPage from "./pages/BookingPage";
import NotFoundPage from "./pages/NotFoundPage";
import ownerRoutes from "./routes/ownerRoutes";
import { I18nProvider } from "./i18n";
import { getCafeSlug, readStoredSession, storeSession } from "./utils/guestSession";
import { readStorage, writeStorage } from "./utils/storage";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";

const NAME_KEY = "smartcafe_name";

// The old /booking address goes to the current cafe's own page.
function OldBookingRoute() {
  const slug = getCafeSlug();
  return slug ? <Navigate to={`/c/${slug}/booking`} replace /> : <BookingPage />;
}

function App() {
  const [session, setSession] = useState(() => readStoredSession());
  const [customerName, setCustomerName] = useState(
    () => readStorage(NAME_KEY, "")
  );
  const [cartCount, setCartCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  function handleSaveSession(nextSession) {
    storeSession(nextSession);
    setSession(nextSession);
  }

  function handleClearSession() {
    storeSession(null);
    setSession(null);
    setCartCount(0);
  }

  function handleSaveCustomerName(name) {
    const trimmed = name.trim();
    setCustomerName(trimmed);
    writeStorage(NAME_KEY, trimmed);
  }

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
    <ErrorBoundary>
      <I18nProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout session={session} cartCount={cartCount} onSaveSession={handleSaveSession} />}>
              <Route path="/table/:qrToken" element={menuPage} />
              <Route path="/menu" element={menuPage} />
              <Route path="/c/:slug" element={menuPage} />
              <Route path="/c/:slug/booking" element={<BookingPage />} />
              <Route path="/booking" element={<OldBookingRoute />} />
              <Route path="/order/:orderId" element={<OrderPage />} />
              <Route path="/bill" element={<BillPage session={session} />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            <Route element={<SiteLayout />}>{ownerRoutes}</Route>
          </Routes>
        </BrowserRouter>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
