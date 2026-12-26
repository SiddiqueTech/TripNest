import { useCallback, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useCollection } from "./useStore";
import { useUserData } from "../context/UserDataContext";
import { toggleFavorite } from "../services/db";

export function useFavorites() {
  const { user, isBackendUser } = useAuth();
  const favorites = useCollection("favorites");
  const { savedTours, saveTour } = useUserData();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const pendingRef = useRef(new Set());
  const [pendingIds, setPendingIds] = useState(new Set());

  const ids = useMemo(
    () => new Set(
      isBackendUser
        ? savedTours.map((tour) => tour.id)
        : favorites.filter((f) => f.userId === user?.id).map((f) => f.tourId)
    ),
    [favorites, isBackendUser, savedTours, user]
  );

  const toggle = useCallback(
    async (tourId) => {
      if (pendingRef.current.has(tourId)) return;
      if (!user) {
        toast.info("Please log in to save tours.");
        navigate("/login", { state: { from: location.pathname + location.search } });
        return;
      }
      pendingRef.current.add(tourId);
      setPendingIds(new Set(pendingRef.current));
      try {
        const saved = ids.has(tourId);
        if (isBackendUser) {
          await saveTour(tourId, !saved);
        } else {
          toggleFavorite(tourId);
        }
        toast.success(saved ? "Removed from saved tours." : "Added to saved tours.");
      } catch (e) {
        toast.error(e.message);
      } finally {
        pendingRef.current.delete(tourId);
        setPendingIds(new Set(pendingRef.current));
      }
    },
    [user, isBackendUser, ids, saveTour, toast, navigate, location]
  );

  return {
    ids,
    isSaved: (id) => ids.has(id),
    isPending: (id) => pendingIds.has(id),
    toggle,
  };
}
