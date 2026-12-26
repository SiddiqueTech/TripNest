import { useMemo, useState } from "react";
import { useCatalog } from "../../hooks/useCatalog";
import { DestinationCard } from "../../components/common/Cards";
import { CatalogContentState, EmptyState } from "../../components/common/common";

export default function Destinations() {
  const catalog = useCatalog();
  const { destinations } = catalog;
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");

  const countries = useMemo(
    () => [...new Set(destinations.map((d) => (d.country || "").split(",").pop().trim()).filter(Boolean))].sort(),
    [destinations]
  );
  const list = destinations.filter((d) =>
    (!country || d.country.split(",").pop().trim() === country) &&
    (!q.trim() || `${d.name} ${d.country}`.toLowerCase().includes(q.trim().toLowerCase())));

  return (
    <>
      <section className="page-banner">
        <div className="container"><h1>Destinations</h1><p>Find your next place to explore.</p></div>
      </section>
      <section className="section">
        <div className="container">
          <div className="filters">
            <div className="field filter-wide">
              <label htmlFor="d-q">Search</label>
              <input id="d-q" type="search" placeholder="Search destinations" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="d-c">Country</label>
              <select id="d-c" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">All countries</option>
                {countries.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {!catalog.isDemo && !catalog.hasRemoteData ? (
            <CatalogContentState catalog={catalog} resource="Destinations" />
          ) : list.length === 0 ? <EmptyState title="No destinations found" text="Try a different search." /> : (
            <div className="grid grid-4">{list.map((d) => <DestinationCard key={d.id} destination={d} />)}</div>
          )}
        </div>
      </section>
    </>
  );
}
