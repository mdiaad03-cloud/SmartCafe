import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";

function Layout({ tableNumber, cartCount }) {
  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <Navbar tableNumber={tableNumber} cartCount={cartCount} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default Layout;