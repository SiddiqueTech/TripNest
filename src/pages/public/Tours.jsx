import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useCatalog } from "../../hooks/useCatalog";
import { useCollection } from "../../hooks/useStore";
import { seatsLeft, upcomingDates } from "../../utils/availability";
import { PAGE_SIZE } from "../../constants";
import { TourGrid } from "../../components/common/Cards";
import { CatalogContentState, EmptyState, Pagination } from "../../components/common/common";
import { formatDate } from "../../utils/format";

const PRICE_RANGES = [
  ["", "Any price"], ["0-50000", "Under Rs. 50,000"], ["50000-200000", "Rs. 50,000 – 200,000"],
  ["200000-400000", "Rs. 200,000 – 400,000"], ["400000-", "Above Rs. 400,000"],
];
const DURATIONS = [["", "Any duration"], ["1-3", "1–3 days"], ["4-6", "4–6 days"], ["7-", "7+ days"]];
const SORTS = [
  ["featured", "Featured"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"],
  ["rating", "Top rated"], ["newest", "Newest"],
];

const inRange = (value, range) => {
  if (!range) return true;
  const [min, max] = range.split("-");
  return value >= Number(min || 0) && (max === "" || max === undefined || value <= Number(max));
};

function FilterSelect({ id, label, value, options, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export default function Tours() {
  const catalog = useCatalog();
  const { tours, destinations } = catalog;
  const bookings = useCollection("bookings");
  const [params, setParams] = useSearchParams();

  const f = {
    q: params.get("q") || "",
    destination: params.get("destination") || "",
    category: params.get("category") || "",
    price: params.get("price") || "",
    duration: params.get("duration") || "",
    rating: params.get("rating") || "",
    date: params.get("date") || "",
    travelers: params.get("travelers") || "",
    sort: params.get("sort") || "featured",
    page: Math.max(1, Number(params.get("page")) || 1),
  };

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  const categories = useMemo(() => [...new Set(tours.map((t) => t.category))].sort(), [tours]);

  const results = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const need = Number(f.travelers) || 1;
    const list = tours.filter((t) => {
      if (q && !`${t.title} ${t.location} ${t.shortDescription} ${t.category}`.toLowerCase().includes(q)) return false;
      if (f.destination && t.destination?.slug !== f.destination) return false;
      if (f.category && t.category !== f.category) return false;
      if (!inRange(t.price, f.price)) return false;
      if (!inRange(t.days, f.duration)) return false;
      if (f.rating && !(t.rating >= Number(f.rating))) return false;
      if (f.date || f.travelers) {
        return upcomingDates(t).some((d) => d >= (f.date || "") && seatsLeft(t, d, bookings) >= need);
      }
      return true;
    });
    const sorters = {
      featured: (a, b) => Number(b.featured) - Number(a.featured) || (b.rating ?? 0) - (a.rating ?? 0),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
      newest: (a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""),
    };
    return list.sort(sorters[f.sort] || sorters.featured);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tours, bookings, params]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(f.page, totalPages);
  const pageItems = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilters = ["q", "destination", "category", "price", "duration", "rating", "date", "travelers"].some((k) => f[k]);

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <h1>Explore Our Tours</h1>
          <p>Search, filter and compare trips to find the one that fits you.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="filters" role="search">
            <div className="field filter-wide">
              <label htmlFor="f-q">Search</label>
              <input id="f-q" type="search" placeholder="Tour name, place or keyword" value={f.q} onChange={(e) => setParam("q", e.target.value)} />
            </div>
            <FilterSelect id="f-dest" label="Destination" value={f.destination} onChange={(v) => setParam("destination", v)}
              options={[["", "All destinations"], ...destinations.map((d) => [d.slug, d.name])]} />
            <FilterSelect id="f-cat" label="Category" value={f.category} onChange={(v) => setParam("category", v)}
              options={[["", "All categories"], ...categories.map((c) => [c, c])]} />
            <FilterSelect id="f-price" label="Price" value={f.price} onChange={(v) => setParam("price", v)} options={PRICE_RANGES} />
            <FilterSelect id="f-dur" label="Duration" value={f.duration} onChange={(v) => setParam("duration", v)} options={DURATIONS} />
            <FilterSelect id="f-rate" label="Rating" value={f.rating} onChange={(v) => setParam("rating", v)}
              options={[["", "Any rating"], ["4", "4.0 & up"], ["4.5", "4.5 & up"]]} />
            <FilterSelect id="f-sort" label="Sort by" value={f.sort} onChange={(v) => setParam("sort", v === "featured" ? "" : v)} options={SORTS} />
          </div>

          <div className="results-bar">
            <p>
              <strong>{results.length}</strong> {results.length === 1 ? "tour" : "tours"} found
              {(f.date || f.travelers) && (
                <span className="muted"> · departures{f.date && ` on/after ${formatDate(f.date)}`}{f.travelers && ` for ${f.travelers} traveler(s)`}</span>
              )}
            </p>
            {hasFilters && <button className="btn btn-ghost btn-sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
          </div>

          {!catalog.isDemo && !catalog.hasRemoteData ? (
            <CatalogContentState catalog={catalog} resource="Tours" />
          ) : pageItems.length === 0 ? (
            <EmptyState title="No tours match your search" text="Try removing a filter or searching for something else."
              action={hasFilters && <button className="btn btn-primary" onClick={() => setParams({}, { replace: true })}>Clear filters</button>} />
          ) : (
            <>
              <TourGrid tours={pageItems} />
              <Pagination page={page} totalPages={totalPages} onChange={(n) => { setParam("page", String(n)); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
