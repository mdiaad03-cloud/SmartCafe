import { Navigate, useLocation } from "react-router-dom";
import { isAdmin } from "../../services/authService";

// Shows the page only to a logged-in admin; everyone else goes to the login page.
function AdminRoute({ children }) {
  const location = useLocation();

  if (!isAdmin()) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

export default AdminRoute;
