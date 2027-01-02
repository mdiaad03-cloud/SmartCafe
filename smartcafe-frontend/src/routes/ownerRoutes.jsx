import { lazy, Suspense } from "react";
import { Navigate, Route } from "react-router-dom";
import AdminRoute from "../components/AdminRoute/AdminRoute";
import PageLoading from "../components/PageLoading/PageLoading";
import { ADMIN_ROLES, BOOKING_ROLES, STAFF_ROLES, SUPER_ROLES } from "../services/authService";

// Owner, staff, platform and marketing pages. They bring their own header,
// so they sit outside the guest layout.
const LandingPage = lazy(() => import("../pages/LandingPage"));
const LoginPage = lazy(() => import("../pages/LoginPage"));
const SignupPage = lazy(() => import("../pages/SignupPage"));
const PrivacyPage = lazy(() => import("../pages/PrivacyPage"));
const TermsPage = lazy(() => import("../pages/TermsPage"));
const DashboardLayout = lazy(() => import("../components/Dashboard/DashboardLayout"));
const OrdersPage = lazy(() => import("../pages/DashboardPage"));
const TablesPage = lazy(() => import("../pages/TablesPage"));
const BookingsPage = lazy(() => import("../pages/StaffBookingsPage"));
const MenuAdminPage = lazy(() => import("../pages/MenuAdminPage"));
const ReportsPage = lazy(() => import("../pages/ReportsPage"));
const StaffPage = lazy(() => import("../pages/StaffPage"));
const QrCodesPage = lazy(() => import("../pages/QrCodesPage"));
const SettingsPage = lazy(() => import("../pages/SettingsPage"));
const SuperPage = lazy(() => import("../pages/SuperPage"));
const SuperCafePage = lazy(() => import("../pages/SuperCafePage"));

const page = (element) => <Suspense fallback={<PageLoading />}>{element}</Suspense>;
const guarded = (roles, element) => <AdminRoute roles={roles}>{page(element)}</AdminRoute>;

const ownerRoutes = [
  <Route key="landing" path="/" element={page(<LandingPage />)} />,
  <Route key="login" path="/login" element={page(<LoginPage />)} />,
  <Route key="old-login" path="/admin/login" element={<Navigate to="/login" replace />} />,
  <Route key="old-admin" path="/admin" element={<Navigate to="/dashboard" replace />} />,
  <Route key="signup" path="/signup" element={page(<SignupPage />)} />,
  <Route key="privacy" path="/privacy" element={page(<PrivacyPage />)} />,
  <Route key="terms" path="/terms" element={page(<TermsPage />)} />,
  <Route key="dashboard" path="/dashboard" element={guarded(STAFF_ROLES, <DashboardLayout />)}>
    <Route index element={page(<OrdersPage />)} />
    <Route path="tables" element={page(<TablesPage />)} />
    <Route path="bookings" element={guarded(BOOKING_ROLES, <BookingsPage />)} />
    <Route path="menu" element={guarded(ADMIN_ROLES, <MenuAdminPage />)} />
    <Route path="reports" element={guarded(ADMIN_ROLES, <ReportsPage />)} />
    <Route path="staff" element={guarded(ADMIN_ROLES, <StaffPage />)} />
    <Route path="qr" element={guarded(ADMIN_ROLES, <QrCodesPage />)} />
    <Route path="settings" element={page(<SettingsPage />)} />
  </Route>,
  <Route key="super" path="/super" element={guarded(SUPER_ROLES, <SuperPage />)} />,
  <Route key="super-cafe" path="/super/cafes/:id" element={guarded(SUPER_ROLES, <SuperCafePage />)} />,
];

export default ownerRoutes;
