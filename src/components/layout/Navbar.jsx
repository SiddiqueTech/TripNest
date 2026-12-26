import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCollection, useSettings } from "../../hooks/useStore";
import Icon from "../common/Icon";

const links = [
  ["/", "Home"],
  ["/tours", "Tours"],
  ["/destinations", "Destinations"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const settings = useSettings();
  const notifications = useCollection("notifications");
  const { pathname } = useLocation();
  // remember on which page each menu was opened, so it closes automatically after navigation
  const [openAt, setOpenAt] = useState(null);
  const [menuAt, setMenuAt] = useState(null);
  const open = openAt === pathname;
  const menu = menuAt === pathname;
  const setOpen = (fn) => setOpenAt((cur) => (fn(cur === pathname) ? pathname : null));
  const setMenu = (fn) => setMenuAt((cur) => (typeof fn === "function" ? (fn(cur === pathname) ? pathname : null) : fn ? pathname : null));
  const navigate = useNavigate();
  const menuRef = useRef(null);

  const unread = user ? notifications.filter((n) => n.userId === user.id && !n.readAt).length : 0;

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuAt(null);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/" className="logo">
          <span className="logo-mark"><Icon name="compass" size={22} /></span>
          {settings.siteName || "TripNest"}
        </Link>

        <button className="nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? "close" : "menu"} size={24} />
        </button>

        <nav className={`nav-links ${open ? "open" : ""}`} aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive ? "active" : "")}>
              {label}
            </NavLink>
          ))}

          <div className="nav-actions">
            {!user ? (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Login</Link>
                <Link to="/signup" className="btn btn-primary btn-sm">Sign Up</Link>
              </>
            ) : (
              <>
                {!isAdmin && (
                  <Link to="/dashboard/notifications" className="icon-btn bell" aria-label={`Notifications, ${unread} unread`}>
                    <Icon name="bell" />
                    {unread > 0 && <span className="bell-count">{unread}</span>}
                  </Link>
                )}
                <div className="account" ref={menuRef}>
                  <button className="btn btn-ghost btn-sm" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
                    <Icon name="user" size={16} /> {user.name.split(" ")[0]}
                  </button>
                  {menu && (
                    <div className="account-menu">
                      {isAdmin ? (
                        <Link to="/admin">Admin Panel</Link>
                      ) : (
                        <>
                          <Link to="/dashboard">Dashboard</Link>
                          <Link to="/dashboard/bookings">My Bookings</Link>
                          <Link to="/dashboard/saved">Saved Tours</Link>
                          <Link to="/dashboard/profile">My Profile</Link>
                        </>
                      )}
                      <button onClick={handleLogout}>Logout</button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
