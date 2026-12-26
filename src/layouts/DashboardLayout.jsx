import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useCollection } from "../hooks/useStore";
import { useUserData } from "../context/UserDataContext";
import Icon from "../components/common/Icon";
import "./dashboard.css";

const items = [
  ["/dashboard", "Overview", "grid", true],
  ["/dashboard/bookings", "My Bookings", "ticket"],
  ["/dashboard/saved", "Saved Tours", "heart"],
  ["/dashboard/notifications", "Notifications", "bell"],
  ["/dashboard/profile", "My Profile", "user"],
  ["/dashboard/settings", "Settings", "settings"],
];

export default function DashboardLayout() {
  const { user, logout, isBackendUser } = useAuth();
  const notifications = useCollection("notifications");
  const userData = useUserData();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const unread = isBackendUser
    ? userData.notifications.filter((n) => !n.readAt).length
    : notifications.filter((n) => n.userId === user.id && !n.readAt).length;
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const currentItem = items.find(([to, , , end]) =>
    end ? pathname === to : pathname.startsWith(to)
  );
  const currentTitle = currentItem?.[1] || "My Account";

  return (
    <div className={`user-dashboard${collapsed ? " is-collapsed" : ""}${mobileOpen ? " mobile-open" : ""}`}>
      {mobileOpen && <button className="dashboard-backdrop" aria-label="Close account menu" onClick={() => setMobileOpen(false)} />}
      <aside className="user-sidebar">
        <div className="dashboard-brand">
          <Link to="/dashboard" className="dashboard-brand-link">
            <span className="dashboard-brand-mark"><Icon name="compass" size={20} /></span>
            <span className="dashboard-brand-name">TripNest <small>TRAVELER SPACE</small></span>
          </Link>
          <button className="dashboard-collapse" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((value) => !value)}>
            <Icon name="chevL" size={16} />
          </button>
        </div>
        <div className="dashboard-user-card">
          <span className="dashboard-avatar">{initials || <Icon name="user" />}</span>
          <span className="dashboard-user-copy"><strong>{user.name}</strong><small>{user.email}</small><em>Member account</em></span>
        </div>
        <nav className="dashboard-nav" aria-label="Dashboard">
          <p className="dashboard-nav-label">Your account</p>
          {items.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => (isActive ? "active" : "")}>
              <Icon name={icon} size={18} />
              <span className="dashboard-nav-text">{label}</span>
              {label === "Notifications" && unread > 0 && <span className="count-pill">{unread}</span>}
            </NavLink>
          ))}
          <div className="dashboard-nav-divider" />
          <button className="dashboard-logout" onClick={() => { logout(); navigate("/"); }}>
            <Icon name="logout" size={18} /><span className="dashboard-nav-text">Sign out</span>
          </button>
        </nav>
        <div className="dashboard-sidebar-footer">
          <Icon name="shield" size={16} />
          <span><strong>Your trips, all in one place</strong><small>Plan every detail with ease.</small></span>
        </div>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <button className="dashboard-mobile-toggle" aria-label={mobileOpen ? "Close account menu" : "Open account menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((value) => !value)}>
            <Icon name={mobileOpen ? "close" : "menu"} />
          </button>
          <div className="dashboard-breadcrumb"><span>Account</span><Icon name="chevR" size={14} /><strong>{currentTitle}</strong></div>
          <Link to="/tours" className="btn btn-primary btn-sm"><Icon name="compass" size={15} /> Explore tours</Link>
        </header>
        <section className="dashboard-content"><Outlet /></section>
      </main>
    </div>
  );
}
