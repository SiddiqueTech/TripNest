import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCatalog } from "../../hooks/useCatalog";
import { useCollection } from "../../hooks/useStore";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useUserData } from "../../context/UserDataContext";
import { useFavorites } from "../../hooks/useFavorites";
import { createBooking } from "../../services/db";
import { seatsLeft, upcomingDates } from "../../utils/availability";
import { MAX_TRAVELERS } from "../../constants";
import { formatDate, formatPrice, daysLabel } from "../../utils/format";
import { CatalogContentState, EmptyState, SafeImage, Stars } from "../../components/common/common";
import { TourGrid } from "../../components/common/Cards";
import Icon from "../../components/common/Icon";

function BookingPanel({ tour }) {
  const { user, isAdmin, isBackendUser } = useAuth();
  const userData = useUserData();
  const bookings = useCollection("bookings");
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const dates = upcomingDates(tour);

  const [date, setDate] = useState(dates.includes(params.get("date")) ? params.get("date") : "");
  const [travelers, setTravelers] = useState(Math.min(MAX_TRAVELERS, Math.max(1, Number(params.get("travelers")) || 1)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const left = date ? seatsLeft(tour, date, bookings) : null;
  const total = tour.price * travelers;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!date) return setError("Please choose a travel date.");
    if (!user) {
      toast.info("Please log in to complete your booking.");
      return navigate("/login", { state: { from: `${location.pathname}?date=${date}&travelers=${travelers}` } });
    }
    setBusy(true);
    try {
      const booking = isBackendUser
        ? await userData.createBooking({ tourId: tour.id, travelDate: date, travelerCount: travelers })
        : await createBooking({ tourId: tour.id, travelDate: date, travelerCount: travelers });
      toast.success("Booking created!");
      navigate(`/booking/${booking.id}/confirmation`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="booking-panel">
      <p className="muted small">Price per person</p>
      <div className="price big">{formatPrice(tour.price)}</div>

      {dates.length === 0 ? (
        <p className="form-msg error">No upcoming dates are available for this tour right now.</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="b-date">Travel date</label>
            <select id="b-date" value={date} onChange={(e) => setDate(e.target.value)}>
              <option value="">Select a date</option>
              {dates.map((d) => {
                const s = seatsLeft(tour, d, bookings);
                return <option key={d} value={d} disabled={s === 0}>{formatDate(d)} — {s === 0 ? "Sold out" : `${s} seats left`}</option>;
              })}
            </select>
          </div>
          <div className="field">
            <label htmlFor="b-trav">Travelers</label>
            <div className="stepper">
              <button type="button" aria-label="Fewer travelers" onClick={() => setTravelers((n) => Math.max(1, n - 1))}>−</button>
              <input id="b-trav" type="number" min="1" max={MAX_TRAVELERS} value={travelers}
                onChange={(e) => setTravelers(Math.min(MAX_TRAVELERS, Math.max(1, Number(e.target.value) || 1)))} />
              <button type="button" aria-label="More travelers" onClick={() => setTravelers((n) => Math.min(MAX_TRAVELERS, n + 1))}>+</button>
            </div>
            {left !== null && travelers > left && left > 0 && <small className="field-error">Only {left} seats left on this date.</small>}
          </div>
          <div className="total-row"><span>{formatPrice(tour.price)} × {travelers}</span><strong>{formatPrice(total)}</strong></div>
          {error && <p className="form-msg error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block" type="submit" disabled={isAdmin || busy}>
            {isAdmin ? "Admins cannot book" : busy ? "Booking…" : user ? "Book Now" : "Log in to Book"}
          </button>
          <p className="muted small">Payment: pay later. No payment is taken online.</p>
        </form>
      )}
    </aside>
  );
}

export default function Details() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { tours, reviews } = catalog;
  const { isSaved, isPending, toggle } = useFavorites();
  const [active, setActive] = useState(0);

  const tour = tours.find((t) => t.id === id || t.slug === id);
  if (!catalog.isDemo && !catalog.hasRemoteData && (catalog.loading || catalog.error)) {
    return <div className="container section"><CatalogContentState catalog={catalog} resource="Tour details" /></div>;
  }
  if (!tour) {
    return (
      <div className="container section">
        <EmptyState title="Tour not found" text="This tour does not exist or is no longer available."
          action={<Link to="/tours" className="btn btn-primary">Browse tours</Link>} />
      </div>
    );
  }

  const gallery = tour.gallery?.length ? tour.gallery : [tour.image];
  const tourReviews = reviews.filter((r) => r.tourId === tour.id);
  const related = tours.filter((t) => t.id !== tour.id && (t.destinationId === tour.destinationId || t.category === tour.category)).slice(0, 3);

  return (
    <div className="container section">
      <div className="details-head">
        <div>
          <span className="chip chip-static">{tour.category}</span>
          <span className="chip chip-static">{tour.international ? "International" : "Domestic"}</span>
          <h1>{tour.title}</h1>
          <p className="meta"><Icon name="pin" size={15} /> {tour.location} · <Stars value={tour.rating} count={tour.reviewCount} /></p>
        </div>
        <button className={`btn ${isSaved(tour.id) ? "btn-primary" : "btn-ghost"}`} onClick={() => toggle(tour.id)} aria-pressed={isSaved(tour.id)} aria-busy={isPending(tour.id)} disabled={isPending(tour.id)}>
          <Icon name="heart" size={16} filled={isSaved(tour.id)} /> {isSaved(tour.id) ? "Saved" : "Save tour"}
        </button>
      </div>

      <div className="details-layout">
        <div>
          <div className="gallery">
            <SafeImage className="gallery-main" src={gallery[active]} alt={`${tour.title} photo ${active + 1}`} />
            {gallery.length > 1 && (
              <div className="gallery-thumbs">
                {gallery.map((src, i) => (
                  <button key={src + i} className={i === active ? "on" : ""} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`}>
                    <SafeImage src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="facts">
            <div><Icon name="clock" /><span className="muted small">Duration</span><strong>{daysLabel(tour.days)}</strong></div>
            <div><Icon name="users" /><span className="muted small">Group size</span><strong>Up to {tour.capacity}</strong></div>
            <div><Icon name="tag" /><span className="muted small">Category</span><strong>{tour.category}</strong></div>
            <div><Icon name="calendar" /><span className="muted small">Next departure</span><strong>{upcomingDates(tour)[0] ? formatDate(upcomingDates(tour)[0]) : "—"}</strong></div>
          </div>

          <h2>About this tour</h2>
          <p>{tour.description}</p>

          {tour.itinerary?.length > 0 && (
            <>
              <h2>Itinerary</h2>
              <div className="itinerary">
                {tour.itinerary.map((it, i) => (
                  <details key={i} open={i === 0}>
                    <summary><span className="day-tag">{it.day}</span> {it.title}</summary>
                    <p>{it.details}</p>
                  </details>
                ))}
              </div>
            </>
          )}

          <div className="inc-exc">
            <div>
              <h3>Included</h3>
              <ul className="ticks">{(tour.inclusions || []).map((x) => <li key={x}><Icon name="check" size={16} /> {x}</li>)}</ul>
            </div>
            <div>
              <h3>Not included</h3>
              <ul className="crosses">{(tour.exclusions || []).map((x) => <li key={x}><Icon name="close" size={16} /> {x}</li>)}</ul>
            </div>
          </div>

          <h2>Reviews</h2>
          {tourReviews.length === 0 ? (
            <p className="muted">No reviews yet. Travelers can review after completing this trip.</p>
          ) : (
            <div className="review-list">
              {tourReviews.map((r) => (
                <div key={r.id} className="review-item">
                  <div className="review-top"><strong>{r.userName}</strong><Stars value={r.rating} /></div>
                  <p>{r.comment}</p>
                  {r.isSample && <span className="muted small">Sample review</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        <BookingPanel key={tour.id} tour={tour} />
      </div>

      {related.length > 0 && (
        <section className="mt-lg">
          <h2>You may also like</h2>
          <TourGrid tours={related} />
        </section>
      )}
    </div>
  );
}
