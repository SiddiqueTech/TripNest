import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BOOKING_STATUSES } from "../../constants";
import { DataTable, EmptyState, StatusBadge } from "../../components/common/common";
import { getAdminDashboardStats } from "../../services/api";
import { formatDate, formatPrice } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";
import Icon from "../../components/common/Icon";

const emptyStats = {
  totalUsers: 0,
  totalTours: 0,
  totalBookings: 0,
  totalRevenue: 0,
  pendingBookings: 0,
  confirmedBookings: 0,
  bookingStatusCounts: {},
  recentBookings: [],
  recentUsers: [],
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminDashboardStats()
        .then((result) => { if (active) setStats({ ...emptyStats, ...result }); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [reload]);

  const statusCounts = BOOKING_STATUSES.map((status) => [
    status,
    stats.bookingStatusCounts?.[status] || 0,
  ]);
  const statusTotal = statusCounts.reduce((total, [, count]) => total + count, 0);
  const max = Math.max(1, ...statusCounts.map(([, count]) => count));
  const chartColors = ["#087c79", "#e5a64c", "#4266a1", "#43a178", "#bd6259"];
  const chartStops = statusCounts.map(([, count], index) => {
    const precedingCount = statusCounts.slice(0, index).reduce((total, [, value]) => total + value, 0);
    const start = statusTotal ? (precedingCount / statusTotal) * 100 : 0;
    const end = statusTotal ? ((precedingCount + count) / statusTotal) * 100 : 0;
    return `${chartColors[index % chartColors.length]} ${start}% ${end}%`;
  });
  const cards = [
    ["Total users", stats.totalUsers.toLocaleString(), "Registered accounts", "users", "teal"],
    ["Total tours", stats.totalTours.toLocaleString(), "In the catalog", "compass", "gold"],
    ["Total bookings", stats.totalBookings.toLocaleString(), "Across all trips", "ticket", "blue"],
    ["Total revenue", formatPrice(stats.totalRevenue), "Confirmed and completed", "tag", "green"],
  ];

  return (
    <div className="admin-overview">
      <section className="admin-welcome">
        <div>
          <span className="admin-eyebrow"><Icon name="grid" size={14} /> TRIPNEST OVERVIEW</span>
          <h1>Welcome back, {user.name.split(" ")[0]}</h1>
          <p>Here’s the latest activity across your travel business.</p>
        </div>
        <Link to="/admin/tours" className="btn btn-primary"><Icon name="compass" size={16} /> Explore catalog</Link>
      </section>
      {loading && <p className="muted" role="status">Loading dashboard…</p>}
      {error && (
        <EmptyState
          title="Dashboard data is unavailable"
          text={error}
          action={<button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Try again</button>}
        />
      )}
      {!loading && !error && (
        <>
          <div className="admin-metric-grid">
            {cards.map(([label, value, note, icon, tone]) => (
              <article className={`admin-metric-card tone-${tone}`} key={label}>
                <span className="admin-metric-icon"><Icon name={icon} size={20} /></span>
                <span className="admin-metric-label">{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </article>
            ))}
          </div>

          <div className="admin-overview-grid">
            <section className="admin-panel admin-booking-panel">
              <div className="admin-panel-heading">
                <div><span className="admin-eyebrow">BOOKING INSIGHTS</span><h2>Booking activity</h2></div>
                <Link to="/admin/bookings">View bookings <Icon name="chevR" size={14} /></Link>
              </div>
              {stats.totalBookings === 0 ? (
                <div className="admin-chart-empty"><span className="admin-chart-empty-icon"><Icon name="ticket" size={22} /></span><strong>No booking activity yet</strong><span>Booking statistics will appear here as trips are reserved.</span></div>
              ) : statusTotal === 0 ? (
                <div className="admin-chart-empty"><strong>Status breakdown unavailable</strong><span>The API did not return booking status counts.</span></div>
              ) : (
                <div className="admin-chart-layout">
                  <div className="admin-donut" style={{ background: `conic-gradient(${chartStops.join(", ")})` }} aria-label={`${statusTotal} bookings by status`}>
                    <span><strong>{statusTotal.toLocaleString()}</strong><small>bookings</small></span>
                  </div>
                  <div className="admin-chart-legend">
                    {statusCounts.map(([status, count], index) => (
                      <div className="admin-legend-row" key={status}>
                        <span className="admin-legend-dot" style={{ "--status-color": chartColors[index % chartColors.length] }} />
                        <span>{status}</span><strong>{count.toLocaleString()}</strong>
                        <div className="admin-legend-track"><i style={{ width: `${(count / max) * 100}%`, "--status-color": chartColors[index % chartColors.length] }} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
            <section className="admin-panel admin-quick-panel">
              <div className="admin-panel-heading"><div><span className="admin-eyebrow">SHORTCUTS</span><h2>Quick actions</h2></div></div>
              <div className="admin-quick-actions">
                <Link to="/admin/tours"><span><Icon name="compass" /></span><strong>Manage tours</strong><Icon name="chevR" size={16} /></Link>
                <Link to="/admin/destinations"><span><Icon name="map" /></span><strong>Destinations</strong><Icon name="chevR" size={16} /></Link>
                <Link to="/admin/bookings"><span><Icon name="ticket" /></span><strong>Review bookings</strong><Icon name="chevR" size={16} /></Link>
                <Link to="/admin/messages"><span><Icon name="message" /></span><strong>Read messages</strong><Icon name="chevR" size={16} /></Link>
              </div>
            </section>
          </div>

          <section className="admin-panel admin-table-panel">
            <div className="admin-panel-heading">
              <div><span className="admin-eyebrow">LATEST ACTIVITY</span><h2>Recent bookings</h2></div>
              <Link to="/admin/bookings">See all <Icon name="chevR" size={14} /></Link>
            </div>
            <DataTable rows={stats.recentBookings} empty="No recent bookings." columns={[
              { label: "Reference", render: (booking) => <strong>{booking.bookingReference}</strong> },
              { label: "Customer", render: (booking) => booking.user?.name || "—" },
              { label: "Tour", render: (booking) => booking.tourTitle },
              { label: "Travel date", render: (booking) => formatDate(booking.travelDate) },
              { label: "Total", render: (booking) => formatPrice(booking.totalPrice) },
              { label: "Status", render: (booking) => <StatusBadge status={booking.status} /> },
            ]} />
          </section>
          <section className="admin-panel admin-table-panel">
            <div className="admin-panel-heading">
              <div><span className="admin-eyebrow">COMMUNITY</span><h2>Recent users</h2></div>
              <Link to="/admin/users">Manage users <Icon name="chevR" size={14} /></Link>
            </div>
            <DataTable rows={stats.recentUsers} empty="No recent users." columns={[
              { label: "Name", render: (recentUser) => <strong>{recentUser.name}</strong> },
              { label: "Email", render: (recentUser) => recentUser.email },
              { label: "Status", render: (recentUser) => recentUser.accountStatus },
              { label: "Joined", render: (recentUser) => formatDate(recentUser.createdAt) },
            ]} />
          </section>
        </>
      )}
    </div>
  );
}
