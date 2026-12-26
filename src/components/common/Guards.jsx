import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { EmptyState } from "./common";

export function RequireUser() {
  const { user, isAdmin, authLoading } = useAuth();
  const location = useLocation();
  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user, isAdmin, isBackendAdmin, authLoading } = useAuth();
  const location = useLocation();
  if (authLoading) return null;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin || !isBackendAdmin) {
    return (
      <div className="container section">
        <EmptyState title="Access denied" text="Sign in with an authorized backend administrator account."
          action={<Link to="/" className="btn btn-primary">Back to Home</Link>} />
      </div>
    );
  }
  return <Outlet />;
}
