import { useState } from "react";
import { BrowserRouter, Routes, Route, Link, useParams } from "react-router-dom";
import Layout from "./layouts/Layout";
import MenuPage from "./pages/MenuPage";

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

function OrderPage() {
  const { orderId } = useParams();

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
        <div className="text-6xl mb-5">✅</div>

        <h1 className="text-3xl font-bold text-green-700 mb-3">
          Order Sent Successfully!
        </h1>

        <p className="text-gray-600 mb-6">
          Your order has been sent to the bar. Please wait while it's being prepared.
        </p>

        <div className="bg-gray-100 rounded-xl p-4 mb-6">
          <p className="text-sm text-gray-500">Your Order Number</p>
          <p className="text-3xl font-bold text-gray-800">#{orderId}</p>
        </div>

        <Link
          to="/"
          className="inline-block bg-amber-700 hover:bg-amber-800 text-white font-semibold px-6 py-3 rounded-lg transition"
        >
          Back to Menu
        </Link>
      </div>
    </div>
  );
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
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;