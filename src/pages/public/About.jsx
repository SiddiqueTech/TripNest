import { Link } from "react-router-dom";
import { useCatalog } from "../../hooks/useCatalog";
import Icon from "../../components/common/Icon";

export default function About() {
  const catalog = useCatalog();
  const { tours, destinations } = catalog;
  const categories = new Set(tours.map((t) => t.category)).size;
  const values = [
    ["compass", "Curated experiences", "We choose routes, hotels and guides carefully so every day of the trip feels worth it."],
    ["tag", "Honest pricing", "You always see the price per person and the total before you confirm."],
    ["users", "People first", "Small groups, local guides and real support when you need it."],
  ];
  return (
    <>
      <section className="page-banner"><div className="container"><h1>About TripNest</h1><p>Making great trips easy to find and easy to book.</p></div></section>
      <section className="section">
        <div className="container two-col">
          <div>
            <h2>Our story</h2>
            <p>TripNest is a travel and tour booking platform built to make planning simple. Browse destinations, compare tours, pick a date and book in a few steps.</p>
            <p>We focus on clear information: what is included, what is not, how many seats are left and what the total will be.</p>
            <Link to="/tours" className="btn btn-primary">Explore tours</Link>
          </div>
          <div className="stats">
            <div><strong>{catalog.loading && !catalog.isDemo ? "…" : catalog.error && !catalog.isDemo && !catalog.hasRemoteData ? "—" : destinations.length}</strong><span>Destinations</span></div>
            <div><strong>{catalog.loading && !catalog.isDemo ? "…" : catalog.error && !catalog.isDemo && !catalog.hasRemoteData ? "—" : tours.length}</strong><span>Tours</span></div>
            <div><strong>{catalog.loading && !catalog.isDemo ? "…" : catalog.error && !catalog.isDemo && !catalog.hasRemoteData ? "—" : categories}</strong><span>Tour categories</span></div>
          </div>
        </div>
      </section>
      <section className="section section-alt">
        <div className="container">
          <div className="section-head"><h2>What we believe in</h2></div>
          <div className="grid grid-3">
            {values.map(([icon, title, text]) => (
              <div className="why" key={title}><span className="why-icon"><Icon name={icon} size={24} /></span><h3>{title}</h3><p className="muted">{text}</p></div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
