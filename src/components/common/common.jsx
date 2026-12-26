import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { resolveImageUrl } from "../../services/api";
import Icon from "./Icon";

export const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#087c79'/><stop offset='1' stop-color='#e5a64c'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/></svg>`
  );

function SafeImageRenderer({ imageUrl, alt, ...rest }) {
  const [failed, setFailed] = useState(false);
  return <img src={failed || !imageUrl ? FALLBACK_IMG : imageUrl} alt={alt} loading="lazy" onError={() => setFailed(true)} {...rest} />;
}

export function SafeImage({ src, alt, ...rest }) {
  const imageUrl = resolveImageUrl(src);
  return <SafeImageRenderer key={imageUrl || "empty"} imageUrl={imageUrl} alt={alt} {...rest} />;
}

export function Stars({ value, count, showEmpty = true }) {
  if (value == null) return showEmpty ? <span className="muted small">No reviews yet</span> : null;
  return (
    <span className="stars" aria-label={`Rated ${value} out of 5`}>
      <Icon name="star" size={15} filled /> <strong>{value}</strong>
      {count != null && <span className="muted small"> ({count})</span>}
    </span>
  );
}

export function StarPicker({ value, onChange }) {
  return (
    <div className="star-picker" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={n <= value ? "on" : ""} onClick={() => onChange(n)}>
          <Icon name="star" size={24} filled={n <= value} />
        </button>
      ))}
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${String(status).toLowerCase().split(" ")[0]}`}>{status}</span>;
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function CatalogContentState({ catalog, resource }) {
  if (catalog.isDemo || catalog.hasRemoteData) return null;
  if (catalog.loading) {
    return <p className="muted" role="status">Loading {resource}…</p>;
  }
  if (!catalog.error) return null;

  return (
    <EmptyState
      title={`${resource} unavailable`}
      text={catalog.error}
      action={<button type="button" className="btn btn-primary" onClick={catalog.retry}>Retry</button>}
    />
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <Icon name="chevL" size={14} /> Prev
      </button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <button key={n} className={`page-num ${n === page ? "active" : ""}`} aria-current={n === page ? "page" : undefined} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
      <button className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next <Icon name="chevR" size={14} />
      </button>
    </nav>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = "Delete", onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{message}</p>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className={`field ${error ? "has-error" : ""}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <small className="muted">{hint}</small>}
      {error && <small className="field-error" role="alert">{error}</small>}
    </div>
  );
}

export function DataTable({ columns, rows, empty = "Nothing to show.", pager }) {
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>{columns.map((c) => <th key={c.label}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length} className="table-empty">{empty}</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((c) => <td key={c.label} data-label={c.label}>{c.render(row)}</td>)}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pager && <Pagination {...pager} onChange={pager.setPage} />}
    </>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="back-link"><Icon name="chevL" size={14} /> {children}</Link>
  );
}
