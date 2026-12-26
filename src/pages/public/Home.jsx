import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCatalog } from "../../hooks/useCatalog";
import { todayISO } from "../../utils/format";
import { DestinationCard, TourGrid } from "../../components/common/Cards";
import { CatalogContentState, EmptyState, Field, Stars } from "../../components/common/common";
import NewsletterForm from "../../components/layout/NewsletterForm";
import Icon from "../../components/common/Icon";

const reasons = [
  ["compass", "Curated Trips", "Every itinerary is planned by people who know the destination."],
  ["tag", "Transparent Pricing", "See the per-person price and the full total before you book."],
  ["headset", "Friendly Support", "Reach our team any time before and during your trip."],
  ["shield", "Easy Booking", "Pick a date, choose travelers and confirm in a few clicks."],
];

export default function Home() {
  const catalog = useCatalog();
  const { tours, destinations, reviews } = catalog;
  const navigate = useNavigate();
  const [form, setForm] = useState({ destination: "", date: "", travelers: 2 });
  const [errors, setErrors] = useState({});

  const featured = tours.filter((t) => t.featured).slice(0, 6);
  const tourName = Object.fromEntries(tours.map((t) => [t.id, t.title]));
  const testimonials = [...reviews]
    .filter((r) => tourName[r.tourId])
    .sort((a, b) => Number(a.isSample) - Number(b.isSample) || b.rating - a.rating)
    .slice(0, 3);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const search = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.destination) next.destination = "Choose a destination";
    if (!form.date) next.date = "Choose a date";
    else if (form.date < todayISO()) next.date = "Date cannot be in the past";
    if (!(Number(form.travelers) >= 1)) next.travelers = "At least 1 traveler";
    setErrors(next);
    if (Object.keys(next).length) return;
    const q = new URLSearchParams({ destination: form.destination, date: form.date, travelers: form.travelers });
    navigate(`/tours?${q.toString()}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <h1>Explore the World, Create Unforgettable Memories</h1>
          <p>Discover handpicked tours to mountains, beaches and cities. Pick your dates and book in minutes.</p>
          <div className="hero-cta">
            <Link to="/tours" className="btn btn-gold">Explore Tours</Link>
            <Link to="/destinations" className="btn btn-outline-light">Discover Destinations</Link>
          </div>
        </div>
      </section>

      <div className="container">
        <form className="search-panel" onSubmit={search} noValidate aria-label="Search tours">
          <Field label="Destination" htmlFor="s-dest" error={errors.destination}>
            <select id="s-dest" value={form.destination} onChange={set("destination")}>
              <option value="">Where to?</option>
              {destinations.map((d) => <option key={d.id} value={d.slug}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Travel date" htmlFor="s-date" error={errors.date}>
            <input id="s-date" type="date" min={todayISO()} value={form.date} onChange={set("date")} />
          </Field>
          <Field label="Travelers" htmlFor="s-trav" error={errors.travelers}>
            <input id="s-trav" type="number" min="1" max="10" value={form.travelers} onChange={set("travelers")} />
          </Field>
          <button className="btn btn-primary search-btn" type="submit"><Icon name="search" size={16} /> Search</button>
        </form>
      </div>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>Popular Destinations</h2>
            <p className="muted">Places our travelers love the most.</p>
          </div>
          {!catalog.isDemo && !catalog.hasRemoteData ? (
            <CatalogContentState catalog={catalog} resource="Destinations" />
          ) : destinations.length === 0 ? <EmptyState title="No destinations yet" /> : (
            <div className="grid grid-4">
              {destinations.slice(0, 8).map((d) => <DestinationCard key={d.id} destination={d} />)}
            </div>
          )}
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <h2>Featured Tours</h2>
            <p className="muted">Hand-picked trips with clear prices and dates.</p>
          </div>
          {!catalog.isDemo && !catalog.hasRemoteData ? (
            <CatalogContentState catalog={catalog} resource="Tours" />
          ) : featured.length === 0 ? (
            <EmptyState title="No featured tours right now" text="Browse all tours instead."
              action={<Link to="/tours" className="btn btn-primary">All Tours</Link>} />
          ) : <TourGrid tours={featured} />}
          <div className="center mt"><Link to="/tours" className="btn btn-ghost">View all tours</Link></div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Why Choose TripNest</h2></div>
          <div className="grid grid-4">
            {reasons.map(([icon, title, text]) => (
              <div className="why" key={title}>
                <span className="why-icon"><Icon name={icon} size={24} /></span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-head">
              <h2>What Travelers Say</h2>
            </div>
            <div className="grid grid-3">
              {testimonials.map((r) => (
                <blockquote className="review-card" key={r.id}>
                  <Stars value={r.rating} />
                  <p>“{r.comment}”</p>
                  <footer>
                    <span className="avatar">{r.userName[0]}</span>
                    <div><strong>{r.userName}</strong><div className="muted small">{tourName[r.tourId]}{r.isSample && " · Sample review"}</div></div>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container newsletter">
          <div>
            <h2>Get travel ideas in your inbox</h2>
            <p>Subscribe to hear about new tours and offers.</p>
            <small className="muted">Email delivery is not enabled yet.</small>
          </div>
          <NewsletterForm />
        </div>
      </section>

      <section className="home-banner">
        <div className="container">
          <h2>Ready for your next adventure?</h2>
          <p>Start exploring tours or talk to our team to plan something special.</p>
          <div className="hero-cta center-cta">
            <Link to="/tours" className="btn btn-gold">Explore Tours</Link>
            <Link to="/contact" className="btn btn-outline-light">Contact Us</Link>
          </div>
        </div>
      </section>
    </>
  );
}
