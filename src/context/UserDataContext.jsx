import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addMySavedTour,
  createMyBooking,
  getMyBookings,
  getMyNotifications,
  getMyProfile,
  getMySavedTours,
  markAllMyNotificationsRead,
  markMyNotificationRead,
  removeMySavedTour,
  updateMyProfile,
} from "../services/api";
import { useAuth } from "./AuthContext";

const UserDataContext = createContext(null);
const emptyResource = () => ({ data: [], loading: false, error: "" });

export function UserDataProvider({ children }) {
  const { user, isBackendUser, authLoading, updateBackendUser } = useAuth();
  const currentUserId = useRef(null);
  const [bookingsState, setBookingsState] = useState(emptyResource);
  const [savedToursState, setSavedToursState] = useState(emptyResource);
  const [notificationsState, setNotificationsState] = useState(emptyResource);
  const [profileState, setProfileState] = useState({ data: null, loading: false, error: "" });

  const loadBookings = useCallback(async () => {
    if (!isBackendUser) return [];
    const userId = user.id;
    setBookingsState((state) => ({ ...state, loading: true, error: "" }));
    try {
      const response = await getMyBookings({ limit: 50 });
      if (currentUserId.current === userId) {
        setBookingsState({ data: response.data, loading: false, error: "" });
      }
      return response.data;
    } catch (error) {
      if (currentUserId.current === userId) {
        setBookingsState((state) => ({ ...state, loading: false, error: error.message }));
      }
      return [];
    }
  }, [isBackendUser, user?.id]);

  const loadSavedTours = useCallback(async () => {
    if (!isBackendUser) return [];
    const userId = user.id;
    setSavedToursState((state) => ({ ...state, loading: true, error: "" }));
    try {
      const response = await getMySavedTours({ limit: 50 });
      if (currentUserId.current === userId) {
        setSavedToursState({ data: response.data, loading: false, error: "" });
      }
      return response.data;
    } catch (error) {
      if (currentUserId.current === userId) {
        setSavedToursState((state) => ({ ...state, loading: false, error: error.message }));
      }
      return [];
    }
  }, [isBackendUser, user?.id]);

  const loadNotifications = useCallback(async () => {
    if (!isBackendUser) return [];
    const userId = user.id;
    setNotificationsState((state) => ({ ...state, loading: true, error: "" }));
    try {
      const response = await getMyNotifications({ limit: 50 });
      if (currentUserId.current === userId) {
        setNotificationsState({ data: response.data, loading: false, error: "" });
      }
      return response.data;
    } catch (error) {
      if (currentUserId.current === userId) {
        setNotificationsState((state) => ({ ...state, loading: false, error: error.message }));
      }
      return [];
    }
  }, [isBackendUser, user?.id]);

  const loadProfile = useCallback(async () => {
    if (!isBackendUser) return null;
    const userId = user.id;
    setProfileState((state) => ({ ...state, loading: true, error: "" }));
    try {
      const profile = await getMyProfile();
      if (currentUserId.current === userId) {
        setProfileState({ data: profile, loading: false, error: "" });
        updateBackendUser(profile);
      }
      return profile;
    } catch (error) {
      if (currentUserId.current === userId) {
        setProfileState((state) => ({ ...state, loading: false, error: error.message }));
      }
      return null;
    }
  }, [isBackendUser, updateBackendUser, user?.id]);

  useEffect(() => {
    currentUserId.current = isBackendUser ? user.id : null;
    if (authLoading) return;
    if (!isBackendUser) {
      setBookingsState(emptyResource());
      setSavedToursState(emptyResource());
      setNotificationsState(emptyResource());
      setProfileState({ data: null, loading: false, error: "" });
      return;
    }

    void Promise.all([
      loadBookings(),
      loadSavedTours(),
      loadNotifications(),
      loadProfile(),
    ]);
  }, [
    authLoading,
    isBackendUser,
    user?.id,
    loadBookings,
    loadSavedTours,
    loadNotifications,
    loadProfile,
  ]);

  const saveTour = useCallback(async (tourId, save) => {
    const result = save ? await addMySavedTour(tourId) : await removeMySavedTour(tourId);
    await loadSavedTours();
    return result;
  }, [loadSavedTours]);

  const createBooking = useCallback(async (payload) => {
    const booking = await createMyBooking(payload);
    await loadBookings();
    return booking;
  }, [loadBookings]);

  const updateProfile = useCallback(async (payload) => {
    const profile = await updateMyProfile(payload);
    updateBackendUser(profile);
    setProfileState({ data: profile, loading: false, error: "" });
    return profile;
  }, [updateBackendUser]);

  const markNotificationRead = useCallback(async (id) => {
    const notification = await markMyNotificationRead(id);
    setNotificationsState((state) => ({
      ...state,
      data: state.data.map((item) => item.id === notification.id ? notification : item),
    }));
    return notification;
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await markAllMyNotificationsRead();
    await loadNotifications();
  }, [loadNotifications]);

  const value = useMemo(() => ({
    bookings: bookingsState.data,
    bookingsLoading: bookingsState.loading,
    bookingsError: bookingsState.error,
    savedTours: savedToursState.data,
    savedToursLoading: savedToursState.loading,
    savedToursError: savedToursState.error,
    notifications: notificationsState.data,
    notificationsLoading: notificationsState.loading,
    notificationsError: notificationsState.error,
    profile: profileState.data,
    profileLoading: profileState.loading,
    profileError: profileState.error,
    refreshBookings: loadBookings,
    refreshSavedTours: loadSavedTours,
    refreshNotifications: loadNotifications,
    refreshProfile: loadProfile,
    saveTour,
    createBooking,
    updateProfile,
    markNotificationRead,
    markAllNotificationsRead,
  }), [
    bookingsState, savedToursState, notificationsState, profileState,
    loadBookings, loadSavedTours, loadNotifications, loadProfile,
    saveTour, createBooking, updateProfile, markNotificationRead, markAllNotificationsRead,
  ]);

  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUserData() {
  return useContext(UserDataContext);
}
