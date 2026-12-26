import { Link } from "react-router-dom";
import { formatPrice, daysLabel } from "../../utils/format";
import { useFavorites } from "../../hooks/useFavorites";
import { SafeImage, Stars } from "./common";
import Icon from "./Icon";

export function TourCard({ tour }) {
  const { isSaved, isPending, toggle } = useFavorites();
  const saved = isSaved(tour.id);
  const pending = isPending(tour.id);
  return (
    <article className="card tour-card">
      <div className="card-img">
        <SafeImage src={tour.image} alt={`${tour.title} - ${tour.location}`} />
        <span className="chip">{tour.category}</span>
        <button className={`save-btn ${saved ? "saved" : ""}`} aria-pressed={saved} aria-busy={pending} disabled={pending}
          aria-label={saved ? `Remove ${tour.title} from saved tours` : `Save ${tour.title}`} onClick={() => toggle(tour.id)}>
          <Icon name="heart" size={18} filled={saved} />
        </button>
      </div>
      <div className="card-body">
        <h3>{tour.title}</h3>
        <p className="meta"><Icon name="pin" size={14} /> {tour.location}</p>
        <p className="meta"><Icon name="clock" size={14} /> {daysLabel(tour.days)} · <Stars value={tour.rating} count={tour.reviewCount} /></p>
        <p className="muted clamp">{tour.shortDescription}</p>
        <div className="card-foot">
          <div><span className="muted small">From</span><div className="price">{formatPrice(tour.price)}</div></div>
          <Link to={`/details/${tour.id}`} className="btn btn-primary btn-sm">View Details</Link>
        </div>
      </div>
    </article>
  );
}

export function DestinationCard({ destination }) {
  return (
    <Link to={`/destinations/${destination.id}`} className="dest-card">
      <SafeImage src={destination.image} alt={destination.name} />
      <div className="dest-overlay">
        <h3>{destination.name}</h3>
        <p>{destination.country}</p>
        <span className="small">{destination.tourCount} {destination.tourCount === 1 ? "tour" : "tours"}</span>
      </div>
    </Link>
  );
}

export function TourGrid({ tours }) {
  return <div className="grid grid-3">{tours.map((t) => <TourCard key={t.id} tour={t} />)}</div>;
}
