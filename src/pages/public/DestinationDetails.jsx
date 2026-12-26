import { Link, useParams } from "react-router-dom";
import { useCatalog } from "../../hooks/useCatalog";
import { CatalogContentState, EmptyState, SafeImage } from "../../components/common/common";
import { TourGrid } from "../../components/common/Cards";
import Icon from "../../components/common/Icon";

export default function DestinationDetails() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { destinations, tours } = catalog;
  const dest = destinations.find((d) => d.id === id || d.slug === id);

  if (!catalog.isDemo && !catalog.hasRemoteData && (catalog.loading || catalog.error)) {
    return <div className="container section"><CatalogContentState catalog={catalog} resource="Destination details" /></div>;
  }
  if (!dest) {
    return (
      <div className="container section">
        <EmptyState title="Destination not found" action={<Link to="/destinations" className="btn btn-primary">All destinations</Link>} />
      </div>
    );
  }
  const related = tours.filter((t) => t.destinationId === dest.id);
  return (
    <>
      <section className="page-banner banner-img destination-banner">
        <SafeImage className="destination-banner-image" src={dest.image} alt="" aria-hidden="true" />
        <div className="container"><h1>{dest.name}</h1><p>{dest.country}</p></div>
      </section>
      <div className="container section">
        <div className="dest-layout">
          <div>
            <h2>Overview</h2>
            <p>{dest.description}</p>
            <h3>Best time to visit</h3>
            <p>{dest.bestTime || "Information coming soon."}</p>
            <p className="muted small">Travel information is sample content and may change.</p>
          </div>
          <div className="info-box">
            <h3>Key attractions</h3>
            <ul className="ticks">{(dest.attractions || []).map((a) => <li key={a}><Icon name="pin" size={15} /> {a}</li>)}</ul>
          </div>
        </div>

        {dest.gallery?.length > 1 && (
          <div className="grid grid-3 mt">
            {dest.gallery.map((src, i) => <SafeImage key={src + i} className="gallery-tile" src={src} alt={`${dest.name} photo ${i + 1}`} />)}
          </div>
        )}

        <div className="section-head left mt-lg">
          <h2>Tours in {dest.name}</h2>
          <Link to={`/tours?destination=${dest.slug}`} className="btn btn-ghost btn-sm">View in tour search</Link>
        </div>
        {related.length === 0 ? <EmptyState title="No tours here yet" text="Check back soon or explore other tours." action={<Link to="/tours" className="btn btn-primary">All tours</Link>} /> : <TourGrid tours={related} />}
      </div>
    </>
  );
}
