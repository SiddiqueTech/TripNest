export function resolveApiBaseUrl(configuredUrl, isProduction = import.meta.env?.PROD === true) {
  const configured = typeof configuredUrl === "string" ? configuredUrl.trim() : "";
  if (isProduction && !configured) {
    throw new Error("TripNest API URL must be configured in production.");
  }

  const apiUrl = (configured || "http://localhost:5000/api").replace(/\/+$/, "");
  let url;
  try {
    url = new URL(apiUrl);
  } catch {
    throw new Error("TripNest API URL is invalid.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("TripNest API URL must use HTTP or HTTPS.");
  }

  const hostname = url.hostname.toLowerCase();
  const isLocal = hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1";
  if (isProduction && url.protocol !== "https:" && !isLocal) {
    throw new Error("TripNest API must use HTTPS in production.");
  }

  return apiUrl;
}

const configuredApiUrl = import.meta.env?.VITE_API_BASE_URL;
export const API_BASE_URL = resolveApiBaseUrl(configuredApiUrl, import.meta.env?.PROD === true);
const API_ORIGIN = new URL(API_BASE_URL).origin;
const TOKEN_KEY = "tripnest:api-token";

export function getApiToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setApiToken(token) {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    throw new Error("Secure browser session storage is unavailable. Admin sign-in cannot continue.");
  }
}

export async function authenticateAccount(email, password) {
  const response = await apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
    token: null,
  });
  if (!response.token || !["user", "admin"].includes(response.user?.role)) {
    throw new Error("Invalid email or password.");
  }
  setApiToken(response.token);
  return response.user;
}

export async function registerAccount({ name, email, password, confirmPassword }) {
  const response = await apiRequest("/auth/register", {
    method: "POST",
    body: { name, email, password, confirmPassword },
    token: null,
  });
  if (!response.token || response.user?.role !== "user") {
    throw new Error("The API did not return a valid user account.");
  }
  setApiToken(response.token);
  return response.user;
}

export async function fetchCurrentAccount() {
  const response = await apiRequest("/auth/me");
  if (!response.user?.id || !["user", "admin"].includes(response.user.role)) {
    throw new Error("The API did not return a valid account.");
  }
  return response.user;
}

export function clearApiToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    console.error("Could not clear the browser API token.");
  }
}

export async function apiRequest(path, { method = "GET", body, token = getApiToken() } = {}) {
  const headers = {};
  let requestBody = body;

  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  if (body && !(body instanceof FormData)) {
    headers["content-type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: requestBody,
    });
  } catch {
    throw new Error("Could not reach the TripNest API. Check that the backend is running.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The TripNest API returned an invalid response.");
  }
  if (!response.ok) {
    throw new Error(payload.message || "The TripNest API request failed.");
  }
  return payload;
}

export async function authenticateAdmin(email, password) {
  const response = await apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
    token: null,
  });
  if (response.user?.role !== "admin" || !response.token) {
    throw new Error("Invalid email or password.");
  }
  setApiToken(response.token);
  return response.user;
}

export async function fetchCurrentAdmin() {
  const response = await apiRequest("/auth/me");
  if (response.user?.role !== "admin") {
    throw new Error("Administrator access required.");
  }
  return response.user;
}

export async function getMyProfile() {
  return (await apiRequest("/user/profile")).data;
}

export async function updateMyProfile(profile) {
  return (await apiRequest("/user/profile", { method: "PUT", body: profile })).data;
}

export async function getMyBookings({ page = 1, limit = 50 } = {}) {
  return apiRequest(`/user/bookings?page=${page}&limit=${limit}`);
}

export async function getMyBooking(id) {
  return (await apiRequest(`/user/bookings/${encodeURIComponent(id)}`)).data;
}

export async function createMyBooking(booking) {
  return (await apiRequest("/user/bookings", { method: "POST", body: booking })).data;
}

export async function getMySavedTours({ page = 1, limit = 50 } = {}) {
  return apiRequest(`/user/saved-tours?page=${page}&limit=${limit}`);
}

export async function addMySavedTour(tourId) {
  return (await apiRequest(`/user/saved-tours/${encodeURIComponent(tourId)}`, { method: "POST", body: {} })).data;
}

export async function removeMySavedTour(tourId) {
  return (await apiRequest(`/user/saved-tours/${encodeURIComponent(tourId)}`, { method: "DELETE" })).data;
}

export async function getMyNotifications({ page = 1, limit = 50 } = {}) {
  return apiRequest(`/user/notifications?page=${page}&limit=${limit}`);
}

export async function markMyNotificationRead(id) {
  return (await apiRequest(`/user/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", body: {} })).data;
}

export async function markAllMyNotificationsRead() {
  return (await apiRequest("/user/notifications/read-all", { method: "PATCH", body: {} })).data;
}

export async function revokeApiSession(token) {
  return apiRequest("/auth/logout", { method: "POST", body: {}, token });
}

export function revokeApiSessionSafely(token, onFailure) {
  return revokeApiSession(token).catch(() => onFailure());
}

export async function uploadTourImage(file) {
  if (!getApiToken()) {
    throw new Error("Sign in with a backend administrator account before uploading images.");
  }
  const form = new FormData();
  form.append("image", file);
  const response = await apiRequest("/uploads/tours", { method: "POST", body: form });
  if (!response.data?.path || !response.data.path.startsWith("/uploads/tours/")) {
    throw new Error("The API did not return a valid tour image path.");
  }
  return response.data;
}

function tourRequestPayload(tour) {
  const {
    title,
    slug,
    destinationId,
    category,
    shortDescription,
    description,
    image,
    gallery,
    price,
    days,
    capacity,
    international,
    itinerary,
    inclusions,
    exclusions,
    availableDates,
    featured,
    active,
  } = tour;
  return {
    title,
    slug,
    destinationId,
    category,
    shortDescription,
    description,
    image,
    gallery,
    price: Number(price),
    days: Number(days),
    capacity: Number(capacity),
    international: Boolean(international),
    itinerary,
    inclusions,
    exclusions,
    availableDates,
    featured: Boolean(featured),
    active: active !== false,
  };
}

export async function createAdminTour(tour) {
  if (!getApiToken()) {
    throw new Error("Sign in with a backend administrator account before saving tours.");
  }
  const response = await apiRequest("/admin/tours", {
    method: "POST",
    body: tourRequestPayload(tour),
  });
  if (!response.data?.id) {
    throw new Error("The API did not return the created tour.");
  }
  return response.data;
}

export async function updateAdminTour(identifier, tour) {
  if (!getApiToken()) {
    throw new Error("Sign in with a backend administrator account before saving tours.");
  }
  const response = await apiRequest(`/admin/tours/${encodeURIComponent(identifier)}`, {
    method: "PUT",
    body: tourRequestPayload(tour),
  });
  if (!response.data?.id) {
    throw new Error("The API did not return the updated tour.");
  }
  return response.data;
}

function adminQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export async function getAdminDashboardStats() {
  return (await apiRequest("/admin/dashboard/stats")).data;
}

export async function getAdminTours(params = {}) {
  return apiRequest(`/admin/tours${adminQuery(params)}`);
}

export async function getAdminTour(identifier) {
  return (await apiRequest(`/admin/tours/${encodeURIComponent(identifier)}`)).data;
}

export async function deleteAdminTour(identifier) {
  return (await apiRequest(`/admin/tours/${encodeURIComponent(identifier)}`, { method: "DELETE" })).data;
}

export async function getAdminDestinations(params = {}) {
  return apiRequest(`/admin/destinations${adminQuery(params)}`);
}

export async function getAdminDestination(id) {
  return (await apiRequest(`/admin/destinations/${encodeURIComponent(id)}`)).data;
}

export async function createAdminDestination(destination) {
  return (await apiRequest("/admin/destinations", { method: "POST", body: destination })).data;
}

export async function updateAdminDestination(id, destination) {
  return (await apiRequest(`/admin/destinations/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: destination,
  })).data;
}

export async function deleteAdminDestination(id) {
  return (await apiRequest(`/admin/destinations/${encodeURIComponent(id)}`, { method: "DELETE" })).data;
}

export async function uploadDestinationImage(file) {
  if (!getApiToken()) {
    throw new Error("Sign in with a backend administrator account before uploading images.");
  }
  const form = new FormData();
  form.append("image", file);
  const response = await apiRequest("/uploads/destinations", { method: "POST", body: form });
  if (!response.data?.path || !response.data.path.startsWith("/uploads/destinations/")) {
    throw new Error("The API did not return a valid destination image path.");
  }
  return response.data;
}

export async function getAdminBookings(params = {}) {
  return apiRequest(`/admin/bookings${adminQuery(params)}`);
}

export async function getAdminBooking(id) {
  return (await apiRequest(`/admin/bookings/${encodeURIComponent(id)}`)).data;
}

export async function updateAdminBookingStatus(id, status) {
  return (await apiRequest(`/admin/bookings/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  })).data;
}

export async function getAdminUsers(params = {}) {
  return apiRequest(`/admin/users${adminQuery(params)}`);
}

export async function getAdminUser(id) {
  return (await apiRequest(`/admin/users/${encodeURIComponent(id)}`)).data;
}

export async function updateAdminUserStatus(id, status) {
  return (await apiRequest(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  })).data;
}

export async function getAdminCategories(params = {}) {
  return apiRequest(`/admin/categories${adminQuery(params)}`);
}

export async function createAdminCategory(category) {
  return (await apiRequest("/admin/categories", { method: "POST", body: category })).data;
}

export async function updateAdminCategory(id, category) {
  return (await apiRequest(`/admin/categories/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: category,
  })).data;
}

export async function deleteAdminCategory(id) {
  return (await apiRequest(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" })).data;
}

export async function getAdminReviews(params = {}) {
  return apiRequest(`/admin/reviews${adminQuery(params)}`);
}

export async function updateAdminReviewStatus(id, status) {
  return (await apiRequest(`/admin/reviews/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  })).data;
}

export async function deleteAdminReview(id) {
  return (await apiRequest(`/admin/reviews/${encodeURIComponent(id)}`, { method: "DELETE" })).data;
}

export async function getAdminMessages(params = {}) {
  return apiRequest(`/admin/messages${adminQuery(params)}`);
}

export async function getAdminMessage(id) {
  return (await apiRequest(`/admin/messages/${encodeURIComponent(id)}`)).data;
}

export async function updateAdminMessageStatus(id, status) {
  const updated = (await apiRequest(`/admin/messages/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  })).data;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("tripnest:admin-messages-changed"));
  return updated;
}

export async function deleteAdminMessage(id) {
  const deleted = (await apiRequest(`/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" })).data;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("tripnest:admin-messages-changed"));
  return deleted;
}

export async function sendContactMessage(message) {
  return apiRequest("/contact", { method: "POST", body: message, token: null });
}

export async function subscribeNewsletter(email) {
  return apiRequest("/newsletter/subscribe", { method: "POST", body: { email }, token: null });
}

export async function unsubscribeNewsletter(email) {
  return apiRequest("/newsletter/unsubscribe", { method: "POST", body: { email }, token: null });
}

export async function getAdminSubscribers(params = {}) {
  return apiRequest(`/admin/subscribers${adminQuery(params)}`);
}

export async function getAdminSubscriber(id) {
  return (await apiRequest(`/admin/subscribers/${encodeURIComponent(id)}`)).data;
}

export async function updateAdminSubscriberStatus(id, status) {
  return (await apiRequest(`/admin/subscribers/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  })).data;
}

export async function deleteAdminSubscriber(id) {
  return (await apiRequest(`/admin/subscribers/${encodeURIComponent(id)}`, { method: "DELETE" })).data;
}

export function resolveImageUrl(imagePath) {
  if (typeof imagePath === "string" && imagePath.startsWith("/uploads/")) {
    return new URL(imagePath, API_ORIGIN).href;
  }
  return imagePath;
}
