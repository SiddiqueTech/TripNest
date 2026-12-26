import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "../components/common/Icon";
import { getAdminMessages } from "../services/api";
import "./dashboard.css";

const groups = [
  { label: "Overview", items: [["/admin", "Dashboard", "grid", true]] },
  { label: "Manage", items: [
    ["/admin/tours", "Tours", "compass"],
    ["/admin/destinations", "Destinations", "map"],
    ["/admin/bookings", "Bookings", "ticket"],
    ["/admin/users", "Users", "users"],
    ["/admin/categories", "Categories", "tag"],
    ["/admin/reviews", "Reviews", "star"],
  ] },
  { label: "Communications", items: [
    ["/admin/messages", "Messages", "message"],
    ["/admin/newsletter", "Newsletter", "mail"],
  ] },
  { label: "Workspace", items: [["/admin/settings", "Settings", "settings"]] },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [messageCountError, setMessageCountError] = useState(false);
  const navigate = useNavigate();
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const currentItem = groups.flatMap((group) => group.items).find(([to, , , end]) =>
    end ? pathname === to : pathname.startsWith(to)
  );

  useEffect(() => {
    let active = true;
    const loadUnreadCount = () => {
      getAdminMessages({ page: 1, limit: 1, status: "unread" })
        .then((result) => {
          if (active) {
            setUnread(result.pagination.total);
            setMessageCountError(false);
          }
        })
        .catch(() => { if (active) setMessageCountError(true); });
    };
    loadUnreadCount();
    window.addEventListener("tripnest:admin-messages-changed", loadUnreadCount);
    return () => {
      active = false;
      window.removeEventListener("tripnest:admin-messages-changed", loadUnreadCount);
    };
  }, [pathname]);

  return (
    <div className={`admin-shell${collapsed ? " is-collapsed" : ""}${mobileOpen ? " mobile-open" : ""}`}>
      {mobileOpen && <button className="dashboard-backdrop" aria-label="Close admin menu" onClick={() => setMobileOpen(false)} />}
      <aside className="admin-side">
        <div className="admin-brand-row">
          <Link to="/admin" className="admin-brand">
            <span className="admin-brand-mark"><Icon name="compass" size={20} /></span>
            <span className="admin-brand-name">TripNest <small>CONTROL CENTER</small></span>
          </Link>
          <button className="admin-collapse" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((value) => !value)}>
            <Icon name="chevL" size={16} />
          </button>
        </div>
        <nav className="admin-nav" aria-label="Admin">
          {groups.map((group) => (
            <div className="admin-nav-group" key={group.label}>
              <p className="admin-nav-label">{group.label}</p>
              {group.items.map(([to, label, icon, end]) => (
                <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => (isActive ? "active" : "")}>
                  <Icon name={icon} size={18} />
                  <span className="admin-nav-text">{label}</span>
                  {label === "Messages" && unread > 0 && <span className="count-pill">{unread}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {messageCountError && <p className="admin-count-error" role="status">Unread message count is unavailable.</p>}
        <Link to="/" className="admin-site-link"><Icon name="compass" size={16} /><span className="admin-nav-text">View public site</span><span className="admin-site-arrow">↗</span></Link>
        <div className="admin-profile">
          <span className="admin-avatar">{initials || <Icon name="user" />}</span>
          <span className="admin-profile-copy"><strong>{user.name}</strong><small>Administrator</small></span>
        </div>
      </aside>
      <div className="admin-body">
        <header className="admin-head">
          <div className="admin-head-left">
            <button className="icon-btn admin-burger" aria-label={mobileOpen ? "Close admin menu" : "Open admin menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((value) => !value)}>
              <Icon name={mobileOpen ? "close" : "menu"} />
            </button>
            <div className="admin-page-context"><span>Workspace</span><Icon name="chevR" size={14} /><strong>{currentItem?.[1] || "Admin"}</strong></div>
          </div>
          <div className="admin-head-actions">
            <Link to="/" className="admin-head-site"><Icon name="compass" size={15} /> Public site</Link>
            <span className="admin-head-avatar">{initials || <Icon name="user" />}</span>
            <button className="btn btn-ghost btn-sm admin-signout" onClick={() => { logout(); navigate("/admin/login"); }}>
              <Icon name="logout" size={15} /> Sign out
            </button>
          </div>
        </header>
        <div className="admin-content"><Outlet /></div>
      </div>
    </div>
  );
}
