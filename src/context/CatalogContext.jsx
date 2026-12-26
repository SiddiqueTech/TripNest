import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useCollection } from "../hooks/useStore";
import { getPublicCatalog } from "../services/catalogApi";

const CatalogContext = createContext(null);
const round1 = (value) => Math.round(value * 10) / 10;

export function CatalogProvider({ children }) {
  const localTours = useCollection("tours");
  const localDestinations = useCollection("destinations");
  const localReviews = useCollection("reviews");
  const [catalogState, setCatalogState] = useState({
    data: null,
    loading: true,
    error: "",
  });
  const [requestNumber, setRequestNumber] = useState(0);

  useEffect(() => {
    let active = true;

    getPublicCatalog()
      .then((data) => {
        if (active) setCatalogState({ data, loading: false, error: "" });
      })
      .catch((error) => {
        if (active) {
          setCatalogState((current) => ({
            ...current,
            loading: false,
            error: error.message,
          }));
        }
      });

    return () => { active = false; };
  }, [requestNumber]);

  const retry = useCallback(() => {
    setCatalogState((current) => ({ ...current, loading: true, error: "" }));
    setRequestNumber((number) => number + 1);
  }, []);

  const value = useMemo(() => {
    const hasRemoteData = catalogState.data !== null;
    const isDemo = !hasRemoteData && import.meta.env?.DEV === true;
    const destinations = hasRemoteData
      ? catalogState.data.destinations.map((destination) => ({ ...destination, active: true }))
      : isDemo ? localDestinations : [];
    const categories = hasRemoteData ? catalogState.data.categories : [];
    const categoriesById = Object.fromEntries(categories.map((category) => [category.id, category]));
    const destMap = Object.fromEntries(destinations.map((destination) => [destination.id, destination]));
    const reviews = (hasRemoteData ? catalogState.data.reviews : isDemo ? localReviews : [])
      .map((review) => hasRemoteData ? { ...review, status: "approved" } : review)
      .filter((review) => review.status === "approved");
    const tours = hasRemoteData
      ? catalogState.data.tours.map((tour) => ({
        ...tour,
        active: true,
        category: tour.category || tour.categoryInfo?.name || categoriesById[tour.categoryId]?.name || "",
      }))
      : isDemo ? localTours : [];
    const enriched = tours.map((tour) => {
      const mine = reviews.filter((review) => review.tourId === tour.id);
      const destination = destMap[tour.destinationId] || tour.destination || null;
      return {
        ...tour,
        destination,
        location: destination
          ? `${destination.name}, ${destination.country}`
          : tour.location || "",
        rating: mine.length
          ? round1(mine.reduce((sum, review) => sum + review.rating, 0) / mine.length)
          : tour.rating ?? null,
        reviewCount: mine.length || tour.reviewCount || 0,
      };
    });
    const publicTours = enriched.filter((tour) =>
      tour.active !== false && tour.destination?.active !== false
    );
    const publicDestinations = destinations
      .filter((destination) => destination.active !== false)
      .map((destination) => ({
        ...destination,
        tourCount: publicTours.filter((tour) => tour.destinationId === destination.id).length,
      }));

    return {
      allTours: enriched,
      tours: publicTours,
      destinations: publicDestinations,
      allDestinations: destinations,
      destMap,
      reviews,
      loading: catalogState.loading,
      error: catalogState.error,
      hasRemoteData,
      isDemo,
      retry,
    };
  }, [catalogState, localDestinations, localReviews, localTours, retry]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCatalogData() {
  return useContext(CatalogContext);
}
