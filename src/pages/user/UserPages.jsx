import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useUserData } from "../../context/UserDataContext";
import { useCollection } from "../../hooks/useStore";
import { useCatalog } from "../../hooks/useCatalog";
import { usePaged } from "../../hooks/usePaged";
import { getMyBooking } from "../../services/api";
import {
  cancelMyBooking, changePassword, createReview, markAllNotificationsRead,
  markNotificationRead, setMyNewsletter, updateProfile,
} from "../../services/db";
import { BOOKING_STATUSES, CANCEL_NOTICE_DAYS } from "../../constants";
import { formatDate, formatDateTime, formatPrice, todayISO } from "../../utils/format";
import { BackLink, ConfirmDialog, DataTable, EmptyState, Field, PageHeader, SafeImage, StarPicker, StatusBadge } from "../../components/common/common";
import { TourGrid } from "../../components/common/Cards";
import Icon from "../../components/common/Icon";

function useMyBookings() {
  const { user, isBackendUser } = useAuth();
  const localBookings = useCollection("bookings");
  const { bookings } = useUserData();
  return useMemo(
    () => isBackendUser ? bookings : localBookings.filter((booking) => booking.userId === user?.id),
    [bookings, isBackendUser, localBookings, user?.id]
  );
}

function useMyBooking(id) {
  const { isBackendUser } = useAuth();
  const bookings = useMyBookings();
  const [remote, setRemote] = useState({ id: null, booking: null, loading: false, error: "" });

  useEffect(() => {
    if (!isBackendUser) return undefined;

    let active = true;
    getMyBooking(id)
      .then((booking) => {
        if (active) setRemote({ id, booking, loading: false, error: "" });
      })
      .catch((error) => {
        if (active) setRemote({ id, booking: null, loading: false, error: error.message });
      });
    return () => { active = false; };
  }, [id, isBackendUser]);

  return isBackendUser
    ? remote.id === id
      ? remote
      : { id, booking: null, loading: true, error: "" }
    : { booking: bookings.find((booking) => booking.id === id) || null, loading: false, error: "" };
}

export function Overview() {
  const { user, isBackendUser } = useAuth();
  const mine = useMyBookings();
  const favorites = useCollection("favorites");
  const localNotifications = useCollection("notifications");
  const { savedTours, savedToursLoading, notifications, notificationsLoading, bookingsLoading, bookingsError } = useUserData();
  const { allTours } = useCatalog();
  const today = todayISO();
  const saved = isBackendUser ? savedTours.length : favorites.filter((f) => f.userId === user.id).length;
  const userNotifications = isBackendUser
    ? notifications
    : localNotifications.filter((notification) => notification.userId === user.id);
  const unreadNotifications = userNotifications.filter((notification) => !notification.readAt).length;
  const upcomingTrips = mine
    .filter((booking) => ["Pending", "Confirmed"].includes(booking.status) && booking.travelDate >= today)
    .sort((a, b) => a.travelDate.localeCompare(b.travelDate))
    .slice(0, 3);
  const recentBookings = [...mine]
    .sort((a, b) => String(b.createdAt || b.travelDate).localeCompare(String(a.createdAt || a.travelDate)))
    .slice(0, 5);
  const loadingByKey = {
    bookings: isBackendUser && bookingsLoading,
    saved: isBackendUser && savedToursLoading,
    notifications: isBackendUser && notificationsLoading,
  };
  const stats = [
    ["Total bookings", loadingByKey.bookings ? "—" : mine.length, "ticket", "Trips booked"],
    ["Upcoming trips", loadingByKey.bookings ? "—" : upcomingTrips.length, "calendar", "Ready for your next getaway"],
    ["Saved tours", loadingByKey.saved ? "—" : saved, "heart", "Your travel shortlist"],
    ["Notifications", loadingByKey.notifications ? "—" : unreadNotifications, "bell", "Unread updates"],
  ];
  return (
    <div className="user-overview">
      <section className="user-welcome">
        <div>
          <span className="user-welcome-kicker"><Icon name="compass" size={15} /> YOUR TRAVEL SPACE</span>
          <h1>Welcome back, {user.name.split(" ")[0]}</h1>
          <p>Your next memorable trip is only a few steps away.</p>
        </div>
        <Link to="/tours" className="btn btn-primary"><Icon name="compass" size={16} /> Find your next trip</Link>
        <span className="user-welcome-art" aria-hidden="true"><Icon name="map" size={90} /></span>
      </section>
      {isBackendUser && bookingsLoading && <p className="muted" role="status">Loading your bookings…</p>}
      {isBackendUser && bookingsError && <p className="form-msg error" role="alert">{bookingsError}</p>}
      <div className="user-stat-grid">
        {stats.map(([label, value, icon, description]) => (
          <article className="user-stat-card" key={label}>
            <span className="user-stat-icon"><Icon name={icon} size={20} /></span>
            <span className="user-stat-label">{label}</span><strong>{value}</strong>
            <small>{description}</small>
          </article>
        ))}
      </div>
      <div className="user-overview-columns">
        <section className="user-panel">
          <div className="user-panel-heading">
            <div><span className="user-section-kicker">ON THE HORIZON</span><h2>Upcoming trips</h2></div>
            <Link to="/dashboard/bookings">All bookings <Icon name="chevR" size={14} /></Link>
          </div>
          {upcomingTrips.length > 0 ? (
            <div className="upcoming-trip-list">
              {upcomingTrips.map((booking) => {
                const tour = allTours.find((item) => item.id === booking.tourId);
                return (
                  <article className="upcoming-trip-card" key={booking.id}>
                    <SafeImage src={tour?.image || booking.tour?.image} alt={booking.tourTitle} />
                    <div className="upcoming-trip-info">
                      <div className="upcoming-trip-top"><span className="user-section-kicker">UPCOMING JOURNEY</span><StatusBadge status={booking.status} /></div>
                      <h3>{booking.tourTitle}</h3>
                      <p><Icon name="pin" size={14} /> {tour?.location || booking.tour?.location || "Destination details unavailable"}</p>
                      <p><Icon name="calendar" size={14} /> {formatDate(booking.travelDate)}</p>
                      <Link to={`/dashboard/bookings/${booking.id}`}>View trip details <Icon name="chevR" size={14} /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : isBackendUser && (bookingsLoading || bookingsError) ? null : (
            <EmptyState title="No upcoming trips" text="When you book a trip, its details will be waiting here." action={<Link to="/tours" className="btn btn-primary btn-sm">Explore tours</Link>} />
          )}
        </section>
        <section className="user-panel user-shortcuts">
          <div className="user-panel-heading"><div><span className="user-section-kicker">MAKE IT YOURS</span><h2>Plan your next step</h2></div></div>
          <Link to="/dashboard/saved"><span><Icon name="heart" size={18} /></span><strong>Revisit saved tours</strong><Icon name="chevR" size={16} /></Link>
          <Link to="/dashboard/profile"><span><Icon name="user" size={18} /></span><strong>Update your profile</strong><Icon name="chevR" size={16} /></Link>
          <Link to="/dashboard/notifications"><span><Icon name="bell" size={18} /></span><strong>Check notifications</strong><Icon name="chevR" size={16} /></Link>
        </section>
      </div>
      <section className="user-panel user-recent-bookings">
        <div className="user-panel-heading">
          <div><span className="user-section-kicker">YOUR JOURNEY</span><h2>Recent bookings</h2></div>
          <Link to="/dashboard/bookings">View all <Icon name="chevR" size={14} /></Link>
        </div>
        {recentBookings.length === 0 && isBackendUser && (bookingsLoading || bookingsError) ? null : recentBookings.length === 0 ? (
          <EmptyState title="Your trips start here" text="Browse the collection and find a journey that feels like yours." action={<Link to="/tours" className="btn btn-primary btn-sm">Browse tours</Link>} />
        ) : <BookingTable rows={recentBookings} />}
      </section>
    </div>
  );
}

function BookingTable({ rows, pager }) {
  const { allTours } = useCatalog();
  return (
    <DataTable rows={rows} pager={pager} empty="No bookings found." columns={[
      { label: "Reference", render: (b) => <strong>{b.bookingReference}</strong> },
      { label: "Tour", render: (b) => {
        const tour = allTours.find((item) => item.id === b.tourId);
        return <span className="user-booking-tour"><SafeImage src={tour?.image || b.tour?.image} alt="" /><span><strong>{b.tourTitle}</strong><small>{tour?.location || b.tour?.location || "Destination details unavailable"}</small></span></span>;
      } },
      { label: "Booking date", render: (b) => formatDate(b.createdAt) },
      { label: "Travel date", render: (b) => formatDate(b.travelDate) },
      { label: "Travelers", render: (b) => b.travelerCount },
      { label: "Total", render: (b) => formatPrice(b.totalPrice) },
      { label: "Status", render: (b) => <StatusBadge status={b.status} /> },
      { label: "", render: (b) => <Link className="btn btn-ghost btn-sm" to={`/dashboard/bookings/${b.id}`}>Details</Link> },
    ]} />
  );
}

export function MyBookings() {
  const { isBackendUser } = useAuth();
  const mine = useMyBookings();
  const { bookingsLoading, bookingsError } = useUserData();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const filtered = mine.filter((b) =>
    (!status || b.status === status) &&
    (!q.trim() || `${b.bookingReference} ${b.tourTitle}`.toLowerCase().includes(q.trim().toLowerCase())));
  const pager = usePaged(filtered, 8);
  return (
    <>
      <PageHeader title="My Bookings" subtitle="All trips you have booked." />
      {isBackendUser && bookingsLoading && <p className="muted" role="status">Loading your bookings…</p>}
      {isBackendUser && bookingsError && <p className="form-msg error" role="alert">{bookingsError}</p>}
      <div className="filters">
        <div className="field filter-wide"><label htmlFor="mb-q">Search</label><input id="mb-q" placeholder="Reference or tour" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="field"><label htmlFor="mb-s">Status</label>
          <select id="mb-s" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{BOOKING_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select></div>
      </div>
      {isBackendUser && (bookingsLoading || bookingsError)
        ? null
        : <BookingTable rows={pager.pageItems} pager={pager} />}
    </>
  );
}

function ReviewForm({ booking }) {
  const reviews = useCollection("reviews");
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const existing = reviews.find((r) => r.bookingId === booking.id);

  if (existing) {
    return <div className="info-box"><h3>Your review</h3><p className="stars">{"★".repeat(existing.rating)}</p><p>{existing.comment}</p>
      {existing.status === "hidden" && <p className="muted small">This review is currently hidden by our team.</p>}</div>;
  }
  const submit = (e) => {
    e.preventDefault();
    try { createReview({ bookingId: booking.id, rating, comment }); toast.success("Thanks for your review!"); setError(""); }
    catch (err) { setError(err.message); }
  };
  return (
    <form className="info-box" onSubmit={submit} noValidate>
      <h3>Rate this trip</h3>
      <StarPicker value={rating} onChange={setRating} />
      <Field label="Your review" htmlFor="rv-text"><textarea id="rv-text" rows="4" value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
      {error && <p className="form-msg error" role="alert">{error}</p>}
      <button className="btn btn-primary">Submit review</button>
    </form>
  );
}

export function BookingDetail() {
  const { id } = useParams();
  const { isBackendUser } = useAuth();
  const { booking, loading, error } = useMyBooking(id);
  const { allTours } = useCatalog();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  if (loading) return <EmptyState title="Loading booking" text="Please wait while we retrieve your booking." />;
  if (!booking) return <EmptyState title="Booking not found" text={error || "This booking does not exist or is not yours."} action={<Link className="btn btn-primary" to="/dashboard/bookings">My bookings</Link>} />;

  const tour = allTours.find((t) => t.id === booking.tourId);
  const canCancel = !isBackendUser && ["Pending", "Confirmed"].includes(booking.status);
  const cancel = () => {
    try { cancelMyBooking(booking.id); toast.success("Booking cancelled."); } catch (e) { toast.error(e.message); }
    setConfirming(false);
  };
  const rows = [
    ["Booking reference", booking.bookingReference], ["Tour", tour ? <Link to={`/details/${tour.id}`}>{booking.tourTitle}</Link> : booking.tourTitle],
    ["Travel date", formatDate(booking.travelDate)], ["Travelers", booking.travelerCount], ["Price per person", formatPrice(booking.unitPrice)],
    ["Total price", <strong key="t">{formatPrice(booking.totalPrice)}</strong>], ["Payment", booking.paymentStatus],
    ["Booked on", formatDateTime(booking.createdAt)], ["Status", <StatusBadge key="s" status={booking.status} />],
  ];
  return (
    <>
      <BackLink to="/dashboard/bookings">Back to bookings</BackLink>
      <PageHeader title="Booking details" />
      <dl className="detail-list">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {canCancel && (
        <>
          <button className="btn btn-danger" onClick={() => setConfirming(true)}>Cancel booking</button>
          <p className="muted small">Pending bookings can be cancelled any time. Confirmed bookings can be cancelled up to {CANCEL_NOTICE_DAYS} days before travel.</p>
        </>
      )}
      {isBackendUser && ["Pending", "Confirmed"].includes(booking.status) && <p className="muted small">Online cancellation is not available for this booking yet. Contact support for assistance.</p>}
      {booking.status === "Completed" && !isBackendUser && <ReviewForm booking={booking} />}
      {booking.status === "Completed" && isBackendUser && <p className="muted small">Online review submission is not available yet.</p>}
      {confirming && <ConfirmDialog title="Cancel this booking?" message={`Booking ${booking.bookingReference} will be cancelled.`} confirmLabel="Yes, cancel" onConfirm={cancel} onCancel={() => setConfirming(false)} />}
    </>
  );
}

export function BookingConfirmation() {
  const { id } = useParams();
  const { booking, loading, error } = useMyBooking(id);
  if (loading) return <div className="container section"><EmptyState title="Loading booking" text="Please wait while we retrieve your booking." /></div>;
  if (!booking) return <div className="container section"><EmptyState title="Booking not found" text={error} action={<Link className="btn btn-primary" to="/dashboard/bookings">My bookings</Link>} /></div>;
  return (
    <div className="container section confirm">
      <div className="confirm-card">
        <span className="confirm-icon"><Icon name="check" size={32} /></span>
        <h1>Booking received!</h1>
        <p className="muted">Your booking is <strong>{booking.status}</strong>. We will confirm it shortly.</p>
        <p className="ref">{booking.bookingReference}</p>
        <dl className="detail-list">
          <div><dt>Tour</dt><dd>{booking.tourTitle}</dd></div>
          <div><dt>Travel date</dt><dd>{formatDate(booking.travelDate)}</dd></div>
          <div><dt>Travelers</dt><dd>{booking.travelerCount}</dd></div>
          <div><dt>Total</dt><dd><strong>{formatPrice(booking.totalPrice)}</strong></dd></div>
          <div><dt>Payment</dt><dd>{booking.paymentStatus}</dd></div>
        </dl>
        <p className="muted small">Payment is collected later. No payment has been taken online.</p>
        <div className="form-actions center-cta">
          <Link to={`/dashboard/bookings/${booking.id}`} className="btn btn-primary">View booking</Link>
          <Link to="/tours" className="btn btn-ghost">Browse more tours</Link>
        </div>
      </div>
    </div>
  );
}

export function SavedTours() {
  const { user, isBackendUser } = useAuth();
  const favorites = useCollection("favorites");
  const { tours } = useCatalog();
  const { savedTours, savedToursLoading, savedToursError } = useUserData();
  const ids = new Set(favorites.filter((f) => f.userId === user.id).map((f) => f.tourId));
  const saved = isBackendUser ? savedTours : tours.filter((t) => ids.has(t.id));
  return (
    <>
      <PageHeader title="Saved Tours" subtitle="Tours you bookmarked for later." />
      {isBackendUser && savedToursLoading && <p className="muted" role="status">Loading saved tours…</p>}
      {isBackendUser && savedToursError && <p className="form-msg error" role="alert">{savedToursError}</p>}
      {!savedToursLoading && !savedToursError && saved.length === 0
        ? <EmptyState title="No saved tours yet" text="Tap the heart on any tour to save it here." action={<Link className="btn btn-primary" to="/tours">Browse tours</Link>} />
        : saved.length > 0 && <TourGrid tours={saved} />}
    </>
  );
}

export function Notifications() {
  const { user, isBackendUser } = useAuth();
  const all = useCollection("notifications");
  const userData = useUserData();
  const toast = useToast();
  const navigate = useNavigate();
  const mine = isBackendUser ? userData.notifications : all.filter((n) => n.userId === user.id);
  const unread = mine.filter((n) => !n.readAt).length;
  const open = async (n) => {
    try {
      if (isBackendUser) await userData.markNotificationRead(n.id);
      else markNotificationRead(n.id);
    } catch (error) {
      toast.error(error.message);
      return;
    }
    if (n.type === "booking" && n.relatedId) navigate(`/dashboard/bookings/${n.relatedId}`);
  };
  const markAll = async () => {
    try {
      if (isBackendUser) await userData.markAllNotificationsRead();
      else markAllNotificationsRead();
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <>
      <PageHeader title="Notifications" subtitle={`${unread} unread`}>
        {unread > 0 && <button className="btn btn-ghost btn-sm" onClick={markAll}>Mark all as read</button>}
      </PageHeader>
      {isBackendUser && userData.notificationsLoading && <p className="muted" role="status">Loading notifications…</p>}
      {isBackendUser && userData.notificationsError && <p className="form-msg error" role="alert">{userData.notificationsError}</p>}
      {!userData.notificationsLoading && !userData.notificationsError && mine.length === 0 ? <EmptyState title="No notifications" text="Booking updates will show up here." /> : mine.length > 0 && (
        <ul className="notif-list">
          {mine.map((n) => (
            <li key={n.id} className={n.readAt ? "" : "unread"}>
                <button onClick={() => open(n)}>
                  <span className="notification-icon"><Icon name={n.type === "booking" ? "ticket" : "bell"} size={18} /></span>
                  <span className="notification-copy"><strong>{n.title}</strong><span>{n.message}</span><small className="muted">{formatDateTime(n.createdAt)}</small></span>
                  {!n.readAt && <span className="notification-unread">New</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ChangePasswordForm() {
  const toast = useToast();
  const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    try { await changePassword(form); toast.success("Password changed."); setForm(empty); setError(""); }
    catch (err) { setError(err.message); }
  };
  return (
    <form className="form-card" onSubmit={submit} noValidate>
      <h3>Change password</h3>
      <Field label="Current password" htmlFor="cp-1"><input id="cp-1" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} /></Field>
      <Field label="New password" htmlFor="cp-2" hint="At least 8 characters with a letter and a number"><input id="cp-2" type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} /></Field>
      <Field label="Confirm new password" htmlFor="cp-3"><input id="cp-3" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} /></Field>
      {error && <p className="form-msg error" role="alert">{error}</p>}
      <button className="btn btn-primary">Update password</button>
    </form>
  );
}

export function Profile() {
  const { user, isBackendUser } = useAuth();
  const toast = useToast();
  const userData = useUserData();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || "", city: user.city || "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isBackendUser) await userData.updateProfile(form);
      else updateProfile(form);
      toast.success("Profile updated.");
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader title="My Profile" subtitle="Keep your details up to date." />
      {isBackendUser && userData.profileLoading && <p className="muted" role="status">Loading profile…</p>}
      {isBackendUser && userData.profileError && <p className="form-msg error" role="alert">{userData.profileError}</p>}
      <div className="user-profile-layout">
        <aside className="user-profile-summary">
          <span className="user-profile-avatar">{user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <span className="user-profile-member"><Icon name="shield" size={14} /> Member since {formatDate(user.createdAt)}</span>
        </aside>
        <form className="form-card user-profile-form" onSubmit={submit} noValidate>
          <div className="user-profile-form-heading">
            <div><span className="user-section-kicker">PERSONAL DETAILS</span><h3>Profile information</h3></div>
          </div>
          <div className="user-profile-fields">
            <Field label="Full name" htmlFor="p-name"><input id="p-name" value={form.name} onChange={set("name")} /></Field>
            <Field label="Email" htmlFor="p-email" hint="Email cannot be changed"><input id="p-email" value={user.email} disabled /></Field>
            <Field label="Phone" htmlFor="p-phone"><input id="p-phone" value={form.phone} onChange={set("phone")} placeholder="+92 300 0000000" /></Field>
            <Field label="City" htmlFor="p-city"><input id="p-city" value={form.city} onChange={set("city")} /></Field>
          </div>
          {error && <p className="form-msg error" role="alert">{error}</p>}
          <div className="form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
        </form>
      </div>
    </>
  );
}

export function UserSettings() {
  const { user, isBackendUser } = useAuth();
  const subs = useCollection("subscribers");
  const toast = useToast();
  const subscribed = subs.some((s) => s.email === user.email && s.status === "subscribed");
  return (
    <>
      <PageHeader title="Settings" subtitle="Account preferences and security." />
      <div className="form-card user-settings-card">
        <h3>Preferences</h3>
        <label className="check">
          <input type="checkbox" checked={subscribed} disabled={isBackendUser} onChange={(e) => { setMyNewsletter(e.target.checked); toast.success(e.target.checked ? "Subscribed to the newsletter." : "Unsubscribed from the newsletter."); }} />
          Subscribe to the TripNest newsletter
        </label>
        <p className="muted small"><Icon name="info" size={14} /> {isBackendUser ? "Newsletter preferences are not connected to the account API yet." : "Email delivery is not connected yet. Your preference is saved for this browser."}</p>
      </div>
      {isBackendUser
        ? <div className="form-card user-settings-card"><h3>Change password</h3><p className="muted small"><Icon name="shield" size={14} /> Password changes are not connected to the account API yet.</p></div>
        : <ChangePasswordForm />}
    </>
  );
}
