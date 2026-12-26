// Local "backend". Every function here behaves like an API endpoint:
// it reads the logged-in user from the session, checks permissions,
// validates input and throws an Error with a clear message on failure.
// Later these functions can be replaced by fetch() calls to the Express API.
import { read, write, clearAll } from "./store";
import {
  seedDestinations, seedTours, seedReviews, seedSettings,
  makeDepartureDates, DEMO_ADMIN, DEMO_USER,
} from "../data/seed";
import {
  ALLOWED_TRANSITIONS, BOOKING_STATUSES, MAX_TRAVELERS, CANCEL_NOTICE_DAYS,
} from "../constants";
import { seatsLeft, upcomingDates } from "../utils/availability";
import { slugify, todayISO, addDaysISO, daysBetween, isValidDate, displayName } from "../utils/format";

const SEED_VERSION = "1";
const nowISO = () => new Date().toISOString();
const list = (name) => read(name, []);
const fail = (message) => { throw new Error(message); };
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || "");
let backendUser = null;

export const uid = (prefix = "id") =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

/* ---------- password helpers (demo-grade hashing, real hashing needs the backend) ---------- */
async function sha256(text) {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381; // fallback when the page is not on a secure origin
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `fallback${h}`;
}
async function hashPassword(password, salt = uid("salt")) {
  return `${salt}$${await sha256(salt + password)}`;
}
async function verifyPassword(password, stored) {
  return (await hashPassword(password, stored.split("$")[0])) === stored;
}
function checkPassword(password) {
  if (!password || password.length < 8) fail("Password must be at least 8 characters.");
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) fail("Password must contain at least one letter and one number.");
}

/* ---------- session / permissions ---------- */
export function currentUser() {
  const session = read("session", null);
  if (!session) return null;
  if (session.backendAuth) {
    return backendUser?.id === session.userId && backendUser.accountStatus === "active"
      ? backendUser
      : null;
  }
  const user = list("users").find((u) => u.id === session.userId);
  return user && user.accountStatus === "active" ? user : null;
}
export function setBackendUser(user) {
  backendUser = user;
}
function requireUser() {
  const user = currentUser();
  if (!user) fail("Please log in to continue.");
  return user;
}
function requireAdmin() {
  const user = requireUser();
  if (user.role !== "admin") fail("You do not have permission to do this.");
  return user;
}

/* ---------- notifications ---------- */
function notify(userId, title, message, type = "info", relatedId = null) {
  write("notifications", [
    { id: uid("n"), userId, title, message, type, relatedId, readAt: null, createdAt: nowISO() },
    ...list("notifications"),
  ]);
}
export function markNotificationRead(id) {
  const user = requireUser();
  write("notifications", list("notifications").map((n) =>
    n.id === id && n.userId === user.id && !n.readAt ? { ...n, readAt: nowISO() } : n));
}
export function markAllNotificationsRead() {
  const user = requireUser();
  write("notifications", list("notifications").map((n) =>
    n.userId === user.id && !n.readAt ? { ...n, readAt: nowISO() } : n));
}

/* ---------- authentication ---------- */
export async function signup({ name, email, password, confirmPassword }) {
  name = (name || "").trim();
  email = (email || "").trim().toLowerCase();
  if (name.length < 2) fail("Please enter your full name.");
  if (!isEmail(email)) fail("Please enter a valid email address.");
  checkPassword(password);
  if (password !== confirmPassword) fail("Passwords do not match.");
  if (list("users").some((u) => u.email === email)) fail("An account with this email already exists.");

  // Public signup ALWAYS creates a normal user. Role cannot be chosen.
  const user = {
    id: uid("u"), name, email, role: "user", accountStatus: "active",
    phone: "", city: "", createdAt: nowISO(), updatedAt: nowISO(),
  };
  const passwordHash = await hashPassword(password);
  write("users", [...list("users"), user]);
  write("credentials", [...list("credentials"), { userId: user.id, passwordHash }]);
  write("session", { userId: user.id });
  notify(user.id, "Welcome to TripNest", "Your account is ready. Explore tours and book your first trip.", "account");
  return user;
}

async function authenticate(email, password) {
  email = (email || "").trim().toLowerCase();
  if (!email || !password) fail("Please enter your email and password.");
  const user = list("users").find((u) => u.email === email);
  const credential = user && list("credentials").find((c) => c.userId === user.id);
  if (!user || !credential || !(await verifyPassword(password, credential.passwordHash))) {
    fail("Invalid email or password.");
  }
  if (user.accountStatus !== "active") fail("This account is suspended. Please contact support.");
  return user;
}
export async function login(email, password) {
  const user = await authenticate(email, password);
  write("session", { userId: user.id });
  return user;
}
export async function adminLogin(email, password) {
  const user = await authenticate(email, password);
  if (user.role !== "admin") fail("Invalid email or password.");
  write("session", { userId: user.id });
  return user;
}
export function logout() {
  write("session", null);
}

export function updateProfile({ name, phone, city }) {
  const user = requireUser();
  name = (name || "").trim();
  phone = (phone || "").trim();
  city = (city || "").trim();
  if (name.length < 2) fail("Please enter your full name.");
  if (phone && !/^[+0-9\s-]{7,20}$/.test(phone)) fail("Enter a valid phone number.");
  if (city.length > 60) fail("City name is too long.");
  const updated = { ...user, name, phone, city, updatedAt: nowISO() };
  write("users", list("users").map((u) => (u.id === user.id ? updated : u)));
  return updated;
}

export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
  const user = requireUser();
  const credential = list("credentials").find((c) => c.userId === user.id);
  if (!(await verifyPassword(currentPassword || "", credential.passwordHash))) fail("Current password is incorrect.");
  checkPassword(newPassword);
  if (newPassword !== confirmPassword) fail("New passwords do not match.");
  if (newPassword === currentPassword) fail("New password must be different from the current one.");
  const passwordHash = await hashPassword(newPassword);
  write("credentials", list("credentials").map((c) => (c.userId === user.id ? { ...c, passwordHash } : c)));
  notify(user.id, "Password changed", "Your password was updated.", "account");
}

// DEVELOPMENT ONLY: no email provider exists yet, so the reset code is returned to the screen.
export function requestPasswordReset(email) {
  email = (email || "").trim().toLowerCase();
  if (!isEmail(email)) fail("Please enter a valid email address.");
  const user = list("users").find((u) => u.email === email);
  if (!user) fail("No account found with this email.");
  const code = String(Math.floor(100000 + Math.random() * 900000));
  write("resets", [
    ...list("resets").filter((r) => r.email !== email),
    { email, code, expiresAt: Date.now() + 15 * 60 * 1000 },
  ]);
  return code;
}
export async function confirmPasswordReset({ email, code, newPassword, confirmPassword }) {
  email = (email || "").trim().toLowerCase();
  const reset = list("resets").find((r) => r.email === email && r.code === String(code || "").trim());
  if (!reset || reset.expiresAt < Date.now()) fail("The reset code is wrong or has expired.");
  checkPassword(newPassword);
  if (newPassword !== confirmPassword) fail("Passwords do not match.");
  const user = list("users").find((u) => u.email === email);
  const passwordHash = await hashPassword(newPassword);
  write("credentials", list("credentials").map((c) => (c.userId === user.id ? { ...c, passwordHash } : c)));
  write("resets", list("resets").filter((r) => r.email !== email));
  notify(user.id, "Password reset", "Your password was reset using a reset code.", "account");
}

/* ---------- favorites ---------- */
export function toggleFavorite(tourId) {
  const user = requireUser();
  if (user.role !== "user") fail("Only traveler accounts can save tours.");
  if (!list("tours").some((t) => t.id === tourId)) fail("Tour not found.");
  const favorites = list("favorites");
  const exists = favorites.some((f) => f.userId === user.id && f.tourId === tourId);
  write("favorites", exists
    ? favorites.filter((f) => !(f.userId === user.id && f.tourId === tourId))
    : [...favorites, { id: uid("f"), userId: user.id, tourId, createdAt: nowISO() }]);
  return !exists;
}

/* ---------- bookings ---------- */
function newReference(bookings) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let ref;
  do {
    ref = "TN-" + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (bookings.some((b) => b.bookingReference === ref));
  return ref;
}

export function createBooking({ tourId, travelDate, travelerCount }) {
  const user = requireUser();
  if (user.role !== "user") fail("Admin accounts cannot make bookings.");
  const tour = list("tours").find((t) => t.id === tourId && t.active);
  if (!tour) fail("This tour is not available.");
  const count = Number(travelerCount);
  if (!Number.isInteger(count) || count < 1) fail("Enter at least 1 traveler.");
  if (count > MAX_TRAVELERS) fail(`You can book up to ${MAX_TRAVELERS} travelers at a time.`);
  if (!upcomingDates(tour).includes(travelDate)) fail("Please choose one of the available travel dates.");

  const bookings = list("bookings");
  const left = seatsLeft(tour, travelDate, bookings); // check + write happen in one step
  if (left === 0) fail("This date is sold out. Please choose another date.");
  if (count > left) fail(`Only ${left} seat${left === 1 ? "" : "s"} left on this date.`);

  const booking = {
    id: uid("b"),
    bookingReference: newReference(bookings),
    userId: user.id,
    tourId: tour.id,
    tourTitle: tour.title,
    travelDate,
    travelerCount: count,
    unitPrice: tour.price,
    totalPrice: tour.price * count,
    status: "Pending",
    paymentStatus: "Pay later (pending)",
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  write("bookings", [booking, ...bookings]);
  notify(user.id, "Booking created", `${booking.bookingReference} for ${tour.title} is pending confirmation.`, "booking", booking.id);
  return booking;
}

function changeStatus(booking, status, byAdmin) {
  if (!BOOKING_STATUSES.includes(status)) fail("Unknown booking status.");
  if (!ALLOWED_TRANSITIONS[booking.status].includes(status)) {
    fail(`A ${booking.status} booking cannot be changed to ${status}.`);
  }
  const updated = { ...booking, status, updatedAt: nowISO() };
  write("bookings", list("bookings").map((b) => (b.id === booking.id ? updated : b)));
  notify(
    booking.userId,
    `Booking ${status.toLowerCase()}`,
    `${booking.bookingReference} (${booking.tourTitle}) is now ${status}${byAdmin ? "" : " as requested"}.`,
    "booking",
    booking.id
  );
  return updated;
}

export function setBookingStatus(bookingId, status) {
  requireAdmin();
  const booking = list("bookings").find((b) => b.id === bookingId);
  if (!booking) fail("Booking not found.");
  return changeStatus(booking, status, true);
}

export function cancelMyBooking(bookingId) {
  const user = requireUser();
  const booking = list("bookings").find((b) => b.id === bookingId && b.userId === user.id);
  if (!booking) fail("Booking not found.");
  if (booking.status === "Confirmed" && daysBetween(todayISO(), booking.travelDate) < CANCEL_NOTICE_DAYS) {
    fail(`Confirmed bookings can only be cancelled ${CANCEL_NOTICE_DAYS}+ days before travel. Please contact support.`);
  }
  return changeStatus(booking, "Cancelled", false);
}

/* ---------- reviews ---------- */
export function createReview({ bookingId, rating, comment }) {
  const user = requireUser();
  const booking = list("bookings").find((b) => b.id === bookingId && b.userId === user.id);
  if (!booking) fail("Booking not found.");
  if (booking.status !== "Completed") fail("You can review a tour after the trip is completed.");
  if (list("reviews").some((r) => r.bookingId === bookingId)) fail("You already reviewed this booking.");
  rating = Number(rating);
  comment = (comment || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail("Choose a rating from 1 to 5.");
  if (comment.length < 10 || comment.length > 600) fail("Review must be 10 to 600 characters.");
  const review = {
    id: uid("r"), tourId: booking.tourId, userId: user.id, bookingId, userName: displayName(user.name),
    rating, comment, status: "approved", isSample: false, createdAt: nowISO(),
  };
  write("reviews", [review, ...list("reviews")]);
  return review;
}
export function setReviewStatus(id, status) {
  requireAdmin();
  if (!["approved", "hidden"].includes(status)) fail("Invalid review status.");
  write("reviews", list("reviews").map((r) => (r.id === id ? { ...r, status } : r)));
}
export function deleteReview(id) {
  requireAdmin();
  write("reviews", list("reviews").filter((r) => r.id !== id));
}

/* ---------- contact + newsletter ---------- */
export function addMessage({ name, email, subject, message }) {
  name = (name || "").trim(); email = (email || "").trim(); subject = (subject || "").trim(); message = (message || "").trim();
  if (name.length < 2) fail("Please enter your name.");
  if (!isEmail(email)) fail("Please enter a valid email address.");
  if (subject.length < 3) fail("Please enter a subject.");
  if (message.length < 10) fail("Message must be at least 10 characters.");
  if (message.length > 2000) fail("Message is too long (max 2000 characters).");
  write("messages", [{ id: uid("m"), name, email, subject, message, status: "unread", createdAt: nowISO() }, ...list("messages")]);
}
export function setMessageStatus(id, status) {
  requireAdmin();
  write("messages", list("messages").map((m) => (m.id === id ? { ...m, status } : m)));
}
export function deleteMessage(id) {
  requireAdmin();
  write("messages", list("messages").filter((m) => m.id !== id));
}

export function addSubscriber(email) {
  email = (email || "").trim().toLowerCase();
  if (!isEmail(email)) fail("Please enter a valid email address.");
  const subs = list("subscribers");
  const existing = subs.find((s) => s.email === email);
  if (existing && existing.status === "subscribed") fail("This email is already subscribed.");
  write("subscribers", existing
    ? subs.map((s) => (s.email === email ? { ...s, status: "subscribed" } : s))
    : [{ id: uid("s"), email, status: "subscribed", createdAt: nowISO() }, ...subs]);
}
export function setMyNewsletter(subscribe) {
  const user = requireUser();
  const subs = list("subscribers");
  const existing = subs.find((s) => s.email === user.email);
  if (existing) {
    write("subscribers", subs.map((s) => (s.email === user.email ? { ...s, status: subscribe ? "subscribed" : "unsubscribed" } : s)));
  } else if (subscribe) {
    write("subscribers", [{ id: uid("s"), email: user.email, status: "subscribed", createdAt: nowISO() }, ...subs]);
  }
}
export function setSubscriberStatus(id, status) {
  requireAdmin();
  write("subscribers", list("subscribers").map((s) => (s.id === id ? { ...s, status } : s)));
}
export function deleteSubscriber(id) {
  requireAdmin();
  write("subscribers", list("subscribers").filter((s) => s.id !== id));
}

/* ---------- admin: tours ---------- */
export function saveTour(data) {
  requireAdmin();
  const tours = list("tours");
  const title = (data.title || "").trim();
  const slug = slugify(data.slug || title);
  const price = Number(data.price);
  const days = Number(data.days);
  const capacity = Number(data.capacity);
  const dates = [...new Set(data.availableDates || [])];

  if (title.length < 3) fail("Title must be at least 3 characters.");
  if (!slug) fail("Slug is required.");
  if (tours.some((t) => t.slug === slug && t.id !== data.id)) fail("Another tour already uses this slug.");
  if (!list("destinations").some((d) => d.id === data.destinationId)) fail("Please choose a destination.");
  if (!(data.shortDescription || "").trim()) fail("Short description is required.");
  if ((data.description || "").trim().length < 20) fail("Full description must be at least 20 characters.");
  if (!(data.image || "").trim()) fail("Main image is required.");
  if (!(data.category || "").trim()) fail("Category is required.");
  if (!Number.isFinite(price) || price <= 0) fail("Price must be greater than 0.");
  if (!Number.isInteger(days) || days < 1 || days > 60) fail("Duration must be between 1 and 60 days.");
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) fail("Capacity must be between 1 and 500 seats.");
  if (dates.some((d) => !isValidDate(d))) fail("Dates must use the format YYYY-MM-DD.");

  const clean = {
    title, slug, price, days, capacity,
    backendId: data.backendId || "",
    destinationId: data.destinationId,
    shortDescription: data.shortDescription.trim(),
    description: data.description.trim(),
    image: data.image.trim(),
    gallery: (data.gallery || []).length ? data.gallery : [data.image.trim()],
    category: data.category.trim(),
    itinerary: data.itinerary || [],
    inclusions: data.inclusions || [],
    exclusions: data.exclusions || [],
    availableDates: dates.sort(),
    featured: !!data.featured,
    active: data.active !== false,
  };

  if (data.id) {
    const existing = tours.find((t) => t.id === data.id);
    if (!existing) fail("Tour not found.");
    const updated = { ...existing, ...clean, updatedAt: nowISO() };
    write("tours", tours.map((t) => (t.id === data.id ? updated : t)));
    return updated;
  }
  const created = { id: uid("tour"), ...clean, isSample: false, createdAt: nowISO(), updatedAt: nowISO() };
  write("tours", [created, ...tours]);
  return created;
}

export function deleteTour(id) {
  requireAdmin();
  if (list("bookings").some((b) => b.tourId === id)) {
    fail("This tour has bookings, so it cannot be deleted. Set it to inactive instead.");
  }
  write("tours", list("tours").filter((t) => t.id !== id));
  write("favorites", list("favorites").filter((f) => f.tourId !== id));
  write("reviews", list("reviews").filter((r) => r.tourId !== id));
}

/* ---------- admin: destinations ---------- */
export function saveDestination(data) {
  requireAdmin();
  const destinations = list("destinations");
  const name = (data.name || "").trim();
  const slug = slugify(data.slug || name);
  if (name.length < 2) fail("Name must be at least 2 characters.");
  if (!slug) fail("Slug is required.");
  if (destinations.some((d) => d.slug === slug && d.id !== data.id)) fail("Another destination already uses this slug.");
  if (!(data.country || "").trim()) fail("Country / region is required.");
  if ((data.description || "").trim().length < 20) fail("Description must be at least 20 characters.");
  if (!(data.image || "").trim()) fail("Main image is required.");

  const clean = {
    name, slug,
    country: data.country.trim(),
    description: data.description.trim(),
    image: data.image.trim(),
    gallery: (data.gallery || []).length ? data.gallery : [data.image.trim()],
    attractions: data.attractions || [],
    bestTime: (data.bestTime || "").trim(),
    active: data.active !== false,
  };
  if (data.id) {
    if (!destinations.some((d) => d.id === data.id)) fail("Destination not found.");
    write("destinations", destinations.map((d) => (d.id === data.id ? { ...d, ...clean } : d)));
    return;
  }
  write("destinations", [{ id: slug, ...clean, createdAt: nowISO() }, ...destinations]);
}
export function deleteDestination(id) {
  requireAdmin();
  if (list("tours").some((t) => t.destinationId === id)) {
    fail("Tours still use this destination. Move or delete them first, or set it to inactive.");
  }
  write("destinations", list("destinations").filter((d) => d.id !== id));
}

/* ---------- admin: users + settings ---------- */
export function setUserStatus(userId, accountStatus) {
  const admin = requireAdmin();
  const target = list("users").find((u) => u.id === userId);
  if (!target) fail("User not found.");
  if (target.role === "admin" || target.id === admin.id) fail("Admin accounts cannot be changed here.");
  if (!["active", "suspended"].includes(accountStatus)) fail("Invalid account status.");
  write("users", list("users").map((u) => (u.id === userId ? { ...u, accountStatus, updatedAt: nowISO() } : u)));
}

export function updateSettings(values) {
  requireAdmin();
  if (!(values.siteName || "").trim()) fail("Site name is required.");
  if (!isEmail(values.contactEmail)) fail("Enter a valid contact email.");
  ["facebook", "instagram", "x"].forEach((key) => {
    if (values[key] && !/^https?:\/\//.test(values[key])) fail("Social links must start with http:// or https://");
  });
  write("settings", { ...read("settings", {}), ...values });
}

export async function resetAllData() {
  requireAdmin();
  clearAll();
  await initDb();
}

/* ---------- first-run seeding ---------- */
export async function initDb() {
  if (read("seedVersion", null) !== SEED_VERSION) {
    const adminId = "u-admin";
    const demoId = "u-demo";
    const dates = makeDepartureDates();
    const stamp = nowISO();

    const users = [
      { id: adminId, name: "TripNest Admin", email: DEMO_ADMIN.email, role: "admin", accountStatus: "active", phone: "", city: "", createdAt: stamp, updatedAt: stamp },
      { id: demoId, name: "Demo Traveler", email: DEMO_USER.email, role: "user", accountStatus: "active", phone: "", city: "Lahore", createdAt: stamp, updatedAt: stamp },
    ];
    const credentials = [
      { userId: adminId, passwordHash: await hashPassword(DEMO_ADMIN.password) },
      { userId: demoId, passwordHash: await hashPassword(DEMO_USER.password) },
    ];
    const tours = seedTours.map((t) => ({ ...t, availableDates: dates, createdAt: stamp, updatedAt: stamp }));
    const mk = (id, ref, tourId, date, count, status) => {
      const tour = tours.find((t) => t.id === tourId);
      return {
        id, bookingReference: ref, userId: demoId, tourId, tourTitle: tour.title, travelDate: date,
        travelerCount: count, unitPrice: tour.price, totalPrice: tour.price * count, status,
        paymentStatus: "Pay later (pending)", createdAt: stamp, updatedAt: stamp,
      };
    };
    const bookings = [
      mk("b-demo-1", "TN-DEMO01", "hunza-valley", addDaysISO(-20), 2, "Completed"),
      mk("b-demo-2", "TN-DEMO02", "skardu-adventure", dates[0], 3, "Confirmed"),
      mk("b-demo-3", "TN-DEMO03", "murree-weekend", dates[1], 2, "Pending"),
    ];

    write("users", users);
    write("credentials", credentials);
    write("destinations", seedDestinations.map((d) => ({ ...d, active: true, createdAt: stamp })));
    write("tours", tours);
    write("bookings", bookings);
    write("favorites", [{ id: "f-demo-1", userId: demoId, tourId: "bali-escape", createdAt: stamp }]);
    write("reviews", seedReviews);
    write("notifications", [
      { id: "n-demo-1", userId: demoId, title: "Booking confirmed", message: "TN-DEMO02 (Skardu Adventure) is now Confirmed.", type: "booking", relatedId: "b-demo-2", readAt: null, createdAt: stamp },
    ]);
    write("messages", []);
    write("subscribers", []);
    write("resets", []);
    write("settings", seedSettings);
    write("session", null);
    write("seedVersion", SEED_VERSION);
    return;
  }

  // Keep sample tours bookable: refresh their dates when they are about to run out
  const tours = list("tours");
  let changed = false;
  const refreshed = tours.map((t) => {
    if (t.isSample && upcomingDates(t).length < 2) {
      changed = true;
      return { ...t, availableDates: makeDepartureDates() };
    }
    return t;
  });
  if (changed) write("tours", refreshed);
}
