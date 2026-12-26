import { useEffect, useState } from "react";
import { useCollection } from "../../hooks/useStore";
import { usePaged } from "../../hooks/usePaged";
import { useToast } from "../../context/ToastContext";
import {
  resetAllData, updateSettings,
} from "../../services/db";
import { ALLOWED_TRANSITIONS, BOOKING_STATUSES } from "../../constants";
import { downloadFile, formatDate, formatDateTime, formatPrice } from "../../utils/format";
import { ConfirmDialog, DataTable, Field, Modal, PageHeader, StatusBadge } from "../../components/common/common";
import Icon from "../../components/common/Icon";
import { ChangePasswordForm } from "../user/UserPages";
import {
  deleteAdminMessage,
  deleteAdminReview,
  deleteAdminSubscriber,
  getAdminBooking,
  getAdminBookings,
  getAdminMessage,
  getAdminMessages,
  getAdminReviews,
  getAdminSubscriber,
  getAdminSubscribers,
  getAdminUser,
  getAdminUsers,
  updateAdminBookingStatus,
  updateAdminMessageStatus,
  updateAdminReviewStatus,
  updateAdminSubscriberStatus,
  updateAdminUserStatus,
} from "../../services/api";

/* ---------------- Bookings ---------------- */
export function AdminBookings() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [bookings, setBookings] = useState([]);
  const [open, setOpen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminBookings({ page: 1, limit: 100, status, q: q.trim(), sort: "newest" })
        .then((result) => { if (active) setBookings(result.data); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [status, q, reload]);

  const rows = bookings;
  const pager = usePaged(rows, 8);
  const view = async (booking) => {
    setOpen(booking);
    try { setOpen(await getAdminBooking(booking.id)); } catch (requestError) { toast.error(requestError.message); }
  };
  const changeStatus = async (booking, nextStatus) => {
    try {
      const updated = await updateAdminBookingStatus(booking.id, nextStatus);
      setBookings((items) => items.flatMap((item) => {
        if (item.id !== updated.id) return [item];
        return status && status !== updated.status ? [] : [updated];
      }));
      setOpen(updated);
      toast.success(`Booking marked ${nextStatus}.`);
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };
  return (
    <>
      <PageHeader title="Manage Bookings" subtitle={loading ? "Loading bookings…" : `${bookings.length} bookings`} />
      <div className="filters">
        <div className="field filter-wide"><label htmlFor="ab-q">Search</label><input id="ab-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reference, tour or customer" /></div>
        <div className="field"><label htmlFor="ab-s">Status</label>
          <select id="ab-s" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{BOOKING_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
      </div>
      {loading && <p className="muted" role="status">Loading bookings…</p>}
      {error && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && <DataTable rows={pager.pageItems} pager={pager} empty="No bookings found." columns={[
        { label: "Reference", render: (b) => <strong>{b.bookingReference}</strong> },
        { label: "Customer", render: (b) => b.user?.name || "—" },
        { label: "Tour", render: (b) => b.tourTitle },
        { label: "Travel date", render: (b) => formatDate(b.travelDate) },
        { label: "Total", render: (b) => formatPrice(b.totalPrice) },
        { label: "Status", render: (b) => <StatusBadge status={b.status} /> },
        { label: "", render: (b) => <button className="btn btn-ghost btn-sm" onClick={() => view(b)}>View</button> },
      ]} />}

      {open && (
        <Modal title={`Booking ${open.bookingReference}`} onClose={() => setOpen(null)}>
          <dl className="detail-list">
            <div><dt>Customer</dt><dd>{open.user?.name} ({open.user?.email})</dd></div>
            <div><dt>Tour</dt><dd>{open.tourTitle}</dd></div>
            <div><dt>Travel date</dt><dd>{formatDate(open.travelDate)}</dd></div>
            <div><dt>Travelers</dt><dd>{open.travelerCount}</dd></div>
            <div><dt>Total</dt><dd>{formatPrice(open.totalPrice)} ({formatPrice(open.unitPrice)} each)</dd></div>
            <div><dt>Payment</dt><dd>{open.paymentStatus}</dd></div>
            <div><dt>Booked on</dt><dd>{formatDateTime(open.createdAt)}</dd></div>
            <div><dt>Status</dt><dd><StatusBadge status={open.status} /></dd></div>
          </dl>
          {ALLOWED_TRANSITIONS[open.status].length === 0 ? (
            <p className="muted">This booking is {open.status.toLowerCase()} and its status can no longer change.</p>
          ) : (
            <>
              <p className="muted small">Change status to:</p>
              <div className="form-actions left">
                {ALLOWED_TRANSITIONS[open.status].map((s) => (
                  <button key={s} className={`btn ${s === "Cancelled" ? "btn-danger" : "btn-primary"}`}
                    onClick={() => changeStatus(open, s)}>{s}</button>
                ))}
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/* ---------------- Users ---------------- */
export function AdminUsers() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminUsers({ page: 1, limit: 100, q: q.trim(), sort: "newest" })
        .then((result) => { if (active) setUsers(result.data); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [q, reload]);

  const rows = users;
  const pager = usePaged(rows, 8);
  const view = async (user) => {
    setOpen(user);
    setDetailLoading(true);
    try { setOpen(await getAdminUser(user.id)); } catch (requestError) { toast.error(requestError.message); }
    finally { setDetailLoading(false); }
  };
  const changeStatus = async (user) => {
    const status = user.accountStatus === "active" ? "suspended" : "active";
    try {
      const updated = await updateAdminUserStatus(user.id, status);
      setUsers((items) => items.map((item) => item.id === updated.id ? updated : item));
      if (open?.id === updated.id) setOpen((current) => ({ ...current, ...updated }));
      toast.success(status === "active" ? "User reactivated." : "User suspended.");
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };

  return (
    <>
      <PageHeader title="Manage Users" subtitle={loading ? "Loading accounts…" : `${users.length} accounts`} />
      <div className="filters"><div className="field filter-wide"><label htmlFor="au-q">Search</label><input id="au-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></div></div>
      {loading && <p className="muted" role="status">Loading accounts…</p>}
      {error && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && <DataTable rows={pager.pageItems} pager={pager} empty="No users found." columns={[
        { label: "Name", render: (u) => <strong>{u.name}</strong> },
        { label: "Email", render: (u) => u.email },
        { label: "Role", render: (u) => <span className={`badge ${u.role === "admin" ? "badge-completed" : "badge-pending"}`}>{u.role}</span> },
        { label: "Status", render: (u) => <span className={`badge ${u.accountStatus === "active" ? "badge-confirmed" : "badge-cancelled"}`}>{u.accountStatus}</span> },
        { label: "Joined", render: (u) => formatDate(u.createdAt) },
        { label: "Actions", render: (u) => (
          <div className="row-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => view(u)}>View</button>
            {u.role === "user" && (
              <button className={`btn btn-sm ${u.accountStatus === "active" ? "btn-danger" : "btn-primary"}`}
                onClick={() => changeStatus(u)}>
                {u.accountStatus === "active" ? "Suspend" : "Activate"}
              </button>
            )}
          </div>) },
      ]} />}
      {open && (
        <Modal title={open.name} onClose={() => setOpen(null)}>
          {detailLoading && <p className="muted" role="status">Loading account details…</p>}
          <dl className="detail-list">
            <div><dt>Email</dt><dd>{open.email}</dd></div>
            <div><dt>Phone</dt><dd>{open.phone || "—"}</dd></div>
            <div><dt>City</dt><dd>{open.city || "—"}</dd></div>
            <div><dt>Role</dt><dd>{open.role}</dd></div>
            <div><dt>Joined</dt><dd>{formatDate(open.createdAt)}</dd></div>
            <div><dt>Bookings</dt><dd>{open.bookingStats?.totalBookings || 0} total · {open.bookingStats?.pendingBookings || 0} pending · {open.bookingStats?.completedBookings || 0} completed</dd></div>
          </dl>
        </Modal>
      )}
    </>
  );
}

/* ---------------- Reviews ---------------- */
export function AdminReviews() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminReviews({ page: 1, limit: 100, status, sort: "newest" })
        .then((result) => { if (active) setReviews(result.data); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [status, reload]);

  const changeStatus = async (review) => {
    const nextStatus = review.status === "approved" ? "hidden" : "approved";
    try {
      const updated = await updateAdminReviewStatus(review.id, nextStatus);
      setReviews((items) => items.flatMap((item) => {
        if (item.id !== updated.id) return [item];
        return status && status !== updated.status ? [] : [updated];
      }));
      toast.success(nextStatus === "approved" ? "Review approved." : "Review hidden.");
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };
  const remove = async () => {
    try {
      await deleteAdminReview(deleting.id);
      setReviews((items) => items.filter((review) => review.id !== deleting.id));
      toast.success("Review deleted.");
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(null);
    }
  };
  const rows = reviews;
  const pager = usePaged(rows, 8);
  return (
    <>
      <PageHeader title="Manage Reviews" subtitle={loading ? "Loading reviews…" : "Hide reviews that are inappropriate or invalid."} />
      <div className="filters"><div className="field"><label htmlFor="ar-s">Status</label>
        <select id="ar-s" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="approved">Approved</option><option value="hidden">Hidden</option></select></div></div>
      {loading && <p className="muted" role="status">Loading reviews…</p>}
      {error && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && <DataTable rows={pager.pageItems} pager={pager} empty="No reviews yet." columns={[
        { label: "Tour", render: (r) => r.tourTitle || "—" },
        { label: "Reviewer", render: (r) => <>{r.userName}{r.isSample && <span className="muted small"> (sample)</span>}</> },
        { label: "Rating", render: (r) => `${r.rating} / 5` },
        { label: "Comment", render: (r) => <span className="clamp-2">{r.comment}</span> },
        { label: "Status", render: (r) => <span className={`badge ${r.status === "approved" ? "badge-confirmed" : "badge-cancelled"}`}>{r.status}</span> },
        { label: "Actions", render: (r) => (
          <div className="row-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => changeStatus(r)}>{r.status === "approved" ? "Hide" : "Approve"}</button>
            <button className="icon-btn danger" aria-label="Delete review" onClick={() => setDeleting(r)}><Icon name="trash" /></button>
          </div>) },
      ]} />}
      {deleting && <ConfirmDialog title="Delete review?" message="This review will be permanently deleted." onConfirm={remove} onCancel={() => setDeleting(null)} />}
    </>
  );
}

/* ---------------- Messages ---------------- */
export function AdminMessages() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [messages, setMessages] = useState([]);
  const [open, setOpen] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminMessages({ page: 1, limit: 100, status, sort: "newest" })
        .then((result) => { if (active) setMessages(result.data); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [status, reload]);

  const changeStatus = async (message) => {
    const nextStatus = message.status === "unread" ? "read" : "unread";
    try {
      const updated = await updateAdminMessageStatus(message.id, nextStatus);
      setMessages((items) => items.flatMap((item) => {
        if (item.id !== updated.id) return [item];
        return status && status !== updated.status ? [] : [updated];
      }));
      if (open?.id === updated.id) setOpen(updated);
      toast.success(`Message marked ${nextStatus}.`);
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };
  const view = async (message) => {
    setOpen(message);
    try {
      const details = await getAdminMessage(message.id);
      setOpen(details);
      if (details.status === "unread") {
        const updated = await updateAdminMessageStatus(details.id, "read");
        setMessages((items) => items.filter((item) => item.id !== updated.id));
        setOpen(updated);
      }
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };
  const remove = async () => {
    try {
      await deleteAdminMessage(deleting.id);
      setMessages((items) => items.filter((message) => message.id !== deleting.id));
      toast.success("Message deleted.");
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(null);
    }
  };
  const rows = messages;
  const pager = usePaged(rows, 8);

  return (
    <>
      <PageHeader title="Contact Messages" subtitle={loading ? "Loading messages…" : `${messages.filter((m) => m.status === "unread").length} unread`} />
      <div className="filters"><div className="field"><label htmlFor="am-s">Status</label>
        <select id="am-s" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="unread">Unread</option><option value="read">Read</option></select></div></div>
      {loading && <p className="muted" role="status">Loading messages…</p>}
      {error && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && <DataTable rows={pager.pageItems} pager={pager} empty="No messages yet." columns={[
        { label: "From", render: (m) => <><strong>{m.name}</strong><div className="muted small">{m.email}</div></> },
        { label: "Subject", render: (m) => m.subject },
        { label: "Received", render: (m) => formatDateTime(m.createdAt) },
        { label: "Status", render: (m) => <span className={`badge ${m.status === "unread" ? "badge-pending" : "badge-confirmed"}`}>{m.status}</span> },
        { label: "Actions", render: (m) => (
          <div className="row-actions">
            <button className="icon-btn" aria-label="Open message" onClick={() => view(m)}><Icon name="eye" /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => changeStatus(m)}>Mark {m.status === "unread" ? "read" : "unread"}</button>
            <button className="icon-btn danger" aria-label="Delete message" onClick={() => setDeleting(m)}><Icon name="trash" /></button>
          </div>) },
      ]} />}
      {open && (
        <Modal title={open.subject} onClose={() => setOpen(null)}>
          <p className="muted small">{open.name} · {open.email} · {formatDateTime(open.createdAt)}</p>
          <p className="pre">{open.message}</p>
          <a className="btn btn-primary" href={`mailto:${open.email}?subject=${encodeURIComponent("Re: " + open.subject)}`}>Reply by email</a>
        </Modal>
      )}
      {deleting && <ConfirmDialog title="Delete message?" message="This message will be permanently deleted." onConfirm={remove} onCancel={() => setDeleting(null)} />}
    </>
  );
}

/* ---------------- Newsletter ---------------- */
export function AdminNewsletter() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [subscribers, setSubscribers] = useState([]);
  const [totalSubscribers, setTotalSubscribers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(null);
  const [deleting, setDeleting] = useState(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminSubscribers({ page: 1, limit: 100, q: q.trim(), status, sort: "newest" })
        .then((result) => {
          if (active) {
            setSubscribers(result.data);
            setTotalSubscribers(result.pagination.total);
          }
        })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [q, status, reload]);

  const rows = subscribers;
  const pager = usePaged(rows, 10);
  const exportCsv = () => downloadFile(
    "tripnest-subscribers.csv",
    ["email,status,subscribed_on", ...subscribers.map((subscriber) =>
      `${subscriber.email},${subscriber.status},${subscriber.createdAt}`
    )].join("\n")
  );
  const changeStatus = async (subscriber) => {
    const nextStatus = subscriber.status === "subscribed" ? "unsubscribed" : "subscribed";
    try {
      const updated = await updateAdminSubscriberStatus(subscriber.id, nextStatus);
      setSubscribers((items) => items.map((item) => item.id === updated.id ? updated : item));
      if (open?.id === updated.id) setOpen(updated);
      toast.success(nextStatus === "subscribed" ? "Subscriber reactivated." : "Subscriber unsubscribed.");
    } catch (requestError) {
      toast.error(requestError.message);
    }
  };
  const view = async (subscriber) => {
    setOpen(subscriber);
    try { setOpen(await getAdminSubscriber(subscriber.id)); }
    catch (requestError) { toast.error(requestError.message); }
  };
  const remove = async () => {
    try {
      await deleteAdminSubscriber(deleting.id);
      setSubscribers((items) => items.filter((subscriber) => subscriber.id !== deleting.id));
      toast.success("Subscriber record deleted.");
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(null);
    }
  };
  return (
    <>
      <PageHeader title="Newsletter Subscribers" subtitle={loading ? "Loading subscribers…" : `${totalSubscribers} matching records`}>
        <button className="btn btn-ghost" onClick={exportCsv} disabled={subscribers.length === 0 || loading}><Icon name="download" size={16} /> Export CSV</button>
      </PageHeader>
      <p className="muted small">Unsubscribing preserves the subscriber record. Email delivery is not enabled. CSV exports the currently loaded results.</p>
      <div className="filters"><div className="field filter-wide"><label htmlFor="an-q">Search</label><input id="an-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email" /></div></div>
      <div className="filters"><div className="field"><label htmlFor="an-status">Status</label>
        <select id="an-status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="subscribed">Subscribed</option><option value="unsubscribed">Unsubscribed</option></select></div></div>
      {loading && <p className="muted" role="status">Loading subscribers…</p>}
      {error && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && <DataTable rows={pager.pageItems} pager={pager} empty="No subscribers found." columns={[
        { label: "Email", render: (s) => s.email },
        { label: "Status", render: (s) => <span className={`badge ${s.status === "subscribed" ? "badge-confirmed" : "badge-cancelled"}`}>{s.status}</span> },
        { label: "Joined", render: (s) => formatDate(s.createdAt) },
        { label: "Actions", render: (s) => (
          <div className="row-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => changeStatus(s)}>{s.status === "subscribed" ? "Unsubscribe" : "Resubscribe"}</button>
            <button className="icon-btn" aria-label={`View ${s.email}`} onClick={() => view(s)}><Icon name="eye" /></button>
            <button className="icon-btn danger" aria-label="Delete subscriber" onClick={() => setDeleting(s)}><Icon name="trash" /></button>
          </div>) },
      ]} />}
      {open && <Modal title="Subscriber details" onClose={() => setOpen(null)}>
        <dl className="detail-list">
          <div><dt>Email</dt><dd>{open.email}</dd></div>
          <div><dt>Status</dt><dd>{open.status}</dd></div>
          <div><dt>Subscribed on</dt><dd>{formatDateTime(open.createdAt)}</dd></div>
          <div><dt>Last updated</dt><dd>{formatDateTime(open.updatedAt)}</dd></div>
        </dl>
      </Modal>}
      {deleting && <ConfirmDialog title="Delete subscriber?" message={`${deleting.email} will be permanently removed. Use Unsubscribe to retain the record.`} onConfirm={remove} onCancel={() => setDeleting(null)} />}
    </>
  );
}

/* ---------------- Settings ---------------- */
export function AdminSettings() {
  const stored = useCollection("settings");
  const toast = useToast();
  const [form, setForm] = useState({ ...stored });
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    try { updateSettings(form); toast.success("Settings saved in this browser."); setError(""); } catch (err) { setError(err.message); }
  };
  const reset = async () => {
    try { await resetAllData(); toast.success("Fallback data restored. Please log in again."); } catch (err) { toast.error(err.message); }
    setResetting(false);
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Basic site details shown to visitors." />
      <p className="settings-notice"><Icon name="info" size={16} /> These settings are not connected to the TripNest API.</p>
      <form className="form-card" onSubmit={submit} noValidate>
        <Field label="Site name" htmlFor="st-name"><input id="st-name" value={form.siteName || ""} onChange={set("siteName")} /></Field>
        <Field label="Tagline" htmlFor="st-tag"><input id="st-tag" value={form.tagline || ""} onChange={set("tagline")} /></Field>
        <Field label="Contact email" htmlFor="st-mail"><input id="st-mail" type="email" value={form.contactEmail || ""} onChange={set("contactEmail")} /></Field>
        <Field label="Contact phone" htmlFor="st-phone"><input id="st-phone" value={form.contactPhone || ""} onChange={set("contactPhone")} /></Field>
        <Field label="Address" htmlFor="st-addr"><input id="st-addr" value={form.address || ""} onChange={set("address")} /></Field>
        <Field label="Facebook URL" htmlFor="st-fb"><input id="st-fb" value={form.facebook || ""} onChange={set("facebook")} /></Field>
        <Field label="Instagram URL" htmlFor="st-ig"><input id="st-ig" value={form.instagram || ""} onChange={set("instagram")} /></Field>
        <Field label="X (Twitter) URL" htmlFor="st-x"><input id="st-x" value={form.x || ""} onChange={set("x")} /></Field>
        {error && <p className="form-msg error" role="alert">{error}</p>}
        <button className="btn btn-primary">Save settings</button>
      </form>

      <ChangePasswordForm />

      <div className="form-card danger-zone">
        <h3>Reset sample data</h3>
        <p className="muted">Restores the sample content saved in this browser. This does not change server accounts, bookings, or catalog records.</p>
        <button className="btn btn-danger" onClick={() => setResetting(true)}>Reset all data</button>
      </div>
      {resetting && <ConfirmDialog title="Reset sample data?" message="Sample content in this browser will be replaced and you will be logged out. Server records will not be affected." confirmLabel="Yes, reset" onConfirm={reset} onCancel={() => setResetting(false)} />}
    </>
  );
}

