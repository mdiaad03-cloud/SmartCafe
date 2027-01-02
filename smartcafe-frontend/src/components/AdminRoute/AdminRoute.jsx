import { Navigate, useLocation } from "react-router-dom";
import { ADMIN_ROLES, getRole } from "../../services/authService";

// Shows the page only to the allowed roles. Signed-out visitors go to the login
// page; staff without the role go to the orders board.
function AdminRoute({ children, roles = ADMIN_ROLES }) {
  const location = useLocation();
  const role = getRole();

  if (!role) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // The orders board is open to every staff role, so this can not loop.
  return roles.includes(role) ? children : <Navigate to="/dashboard" replace />;
}

export default AdminRoute;
