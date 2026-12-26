import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-user-api-test-secret-with-enough-random-variety-73";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { AuthSession },
  { Booking },
  { Notification },
  { Tour },
  { User },
  { env },
] = await Promise.all([
  import("../app.js"),
  import("../models/AuthSession.js"),
  import("../models/Booking.js"),
  import("../models/Notification.js"),
  import("../models/Tour.js"),
  import("../models/User.js"),
  import("../config/env.js"),
]);

const userAId = new mongoose.Types.ObjectId();
const userBId = new mongoose.Types.ObjectId();
const tourId = new mongoose.Types.ObjectId();
const destinationId = new mongoose.Types.ObjectId();
const categoryId = new mongoose.Types.ObjectId();
const state = { users: [], bookings: [], notifications: [], tours: [], catalogTours: [], aggregateBarrier: null };
const originals = {
  mongooseStartSession: mongoose.startSession,
  authSessionExists: AuthSession.exists,
  userFindById: User.findById,
  userFindByIdAndUpdate: User.findByIdAndUpdate,
  userUpdateOne: User.updateOne,
  bookingFind: Booking.find,
  bookingFindOne: Booking.findOne,
  bookingCountDocuments: Booking.countDocuments,
  bookingAggregate: Booking.aggregate,
  bookingCreate: Booking.create,
  bookingDeleteOne: Booking.deleteOne,
  notificationFind: Notification.find,
  notificationFindOne: Notification.findOne,
  notificationFindOneAndUpdate: Notification.findOneAndUpdate,
  notificationCountDocuments: Notification.countDocuments,
  notificationUpdateMany: Notification.updateMany,
  tourFindOne: Tour.findOne,
  tourAggregate: Tour.aggregate,
};

let server;
let baseUrl;
let nextTravelDate;

function queryFor(value) {
  return {
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

function listQuery(items) {
  let result = [...items];
  return {
    sort(sort) {
      const [[field, direction]] = Object.entries(sort);
      result.sort((left, right) => direction * (left[field] > right[field] ? 1 : left[field] < right[field] ? -1 : 0));
      return this;
    },
    skip(count) {
      result = result.slice(count);
      return this;
    },
    limit(count) {
      result = result.slice(0, count);
      return this;
    },
    lean() { return Promise.resolve(result); },
  };
}

function tokenFor(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    jwtid: `session-${String(userId)}`,
  });
}

function request(path, { method = "GET", body, token } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function makeUser(id, name) {
  return new User({
    _id: id,
    name,
    email: `${name.toLowerCase().replace(/\s/g, ".")}@example.test`,
    passwordHash: "not-returned",
    role: "user",
    accountStatus: "active",
    phone: "",
    city: "",
    savedTours: [],
  });
}

function publicTour() {
  return {
    _id: tourId,
    title: "Test Valley Tour",
    slug: "test-valley-tour",
    destinationId,
    categoryId,
    category: "Mountains",
    shortDescription: "A test tour.",
    description: "A longer description for the test valley tour.",
    image: "/images/hunza.jpg",
    gallery: ["/images/hunza.jpg"],
    price: 12500,
    days: 3,
    capacity: 5,
    availableDates: [nextTravelDate],
    active: true,
    rating: 4.5,
    reviewCount: 2,
    location: "Hunza, Pakistan",
    destination: { _id: destinationId, slug: "hunza", name: "Hunza", country: "Pakistan" },
    categoryInfo: { _id: categoryId, slug: "mountains", name: "Mountains" },
  };
}

function bookingFor(userId, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    bookingReference: "TN-TEST01",
    userId,
    tourId,
    tourTitle: "Test Valley Tour",
    travelDate: nextTravelDate,
    travelerCount: 1,
    unitPrice: 12500,
    totalPrice: 12500,
    status: "Pending",
    paymentStatus: "Pay later (pending)",
    createdAt: new Date(),
    ...overrides,
  };
}

function notificationFor(userId, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    userId,
    title: "Booking update",
    message: "Your booking was updated.",
    type: "booking",
    relatedId: null,
    readAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function matchesIdOrSlug(record, filter) {
  if (filter._id && filter._id.$in) {
    return filter._id.$in.some((id) => String(id) === String(record._id));
  }
  if (filter._id && String(filter._id) !== String(record._id)) return false;
  if (filter.slug && filter.slug !== record.slug) return false;
  return true;
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  mongoose.startSession = originals.mongooseStartSession;
  Object.assign(AuthSession, { exists: originals.authSessionExists });
  Object.assign(User, {
    findById: originals.userFindById,
    findByIdAndUpdate: originals.userFindByIdAndUpdate,
    updateOne: originals.userUpdateOne,
  });
  Object.assign(Booking, {
    find: originals.bookingFind,
    findOne: originals.bookingFindOne,
    countDocuments: originals.bookingCountDocuments,
    aggregate: originals.bookingAggregate,
    create: originals.bookingCreate,
    deleteOne: originals.bookingDeleteOne,
  });
  Object.assign(Notification, {
    find: originals.notificationFind,
    findOne: originals.notificationFindOne,
    findOneAndUpdate: originals.notificationFindOneAndUpdate,
    countDocuments: originals.notificationCountDocuments,
    updateMany: originals.notificationUpdateMany,
  });
  Object.assign(Tour, {
    findOne: originals.tourFindOne,
    aggregate: originals.tourAggregate,
  });
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  state.aggregateBarrier = null;
  nextTravelDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  state.users = [makeUser(userAId, "User A"), makeUser(userBId, "User B")];
  state.bookings = [];
  state.notifications = [];
  state.tours = [{
    _id: tourId,
    title: "Test Valley Tour",
    slug: "test-valley-tour",
    price: 12500,
    capacity: 5,
    availableDates: [nextTravelDate],
    active: true,
  }];
  state.catalogTours = [publicTour()];

  AuthSession.exists = async () => true;
  mongoose.startSession = async () => {
    const error = new Error("Transactions are not supported by this test database.");
    error.code = 20;
    throw error;
  };
  User.findById = (id) => queryFor(state.users.find((user) => String(user._id) === String(id)) || null);
  User.findByIdAndUpdate = (id, update) => {
    const user = state.users.find((item) => String(item._id) === String(id));
    if (user) Object.assign(user, update.$set);
    return queryFor(user || null);
  };
  User.updateOne = async (filter, update) => {
    const user = state.users.find((item) => String(item._id) === String(filter._id));
    if (!user) return { matchedCount: 0, modifiedCount: 0 };
    if (update.$addToSet?.savedTours) {
      const id = update.$addToSet.savedTours;
      if (!user.savedTours.some((savedId) => String(savedId) === String(id))) user.savedTours.push(id);
    }
    if (update.$pull?.savedTours) {
      user.savedTours = user.savedTours.filter((savedId) => String(savedId) !== String(update.$pull.savedTours));
    }
    return { matchedCount: 1, modifiedCount: 1 };
  };

  Booking.find = (filter) => listQuery(state.bookings.filter((booking) => String(booking.userId) === String(filter.userId)));
  Booking.findOne = (filter) => queryFor(state.bookings.find((booking) =>
    String(booking._id) === String(filter._id) &&
    String(booking.userId) === String(filter.userId)
  ) || null);
  Booking.countDocuments = async (filter) => state.bookings.filter(
    (booking) => String(booking.userId) === String(filter.userId)
  ).length;
  Booking.aggregate = async (pipeline) => {
    if (state.aggregateBarrier) await state.aggregateBarrier();
    const match = pipeline.find((stage) => stage.$match)?.$match || {};
    const booked = state.bookings
      .filter((booking) =>
        String(booking.tourId) === String(match.tourId) &&
        booking.travelDate === match.travelDate &&
        match.status.$in.includes(booking.status)
      )
      .reduce((sum, booking) => sum + booking.travelerCount, 0);
    return booked ? [{ _id: null, booked }] : [];
  };
  Booking.create = async (data) => {
    const booking = { ...data, _id: new mongoose.Types.ObjectId(), createdAt: new Date(), updatedAt: new Date() };
    state.bookings.push(booking);
    return booking;
  };
  Booking.deleteOne = async (filter) => {
    const index = state.bookings.findIndex((booking) => String(booking._id) === String(filter._id));
    if (index < 0) return { deletedCount: 0 };
    state.bookings.splice(index, 1);
    return { deletedCount: 1 };
  };

  Notification.find = (filter) => listQuery(state.notifications.filter(
    (notification) => String(notification.userId) === String(filter.userId)
  ));
  Notification.findOne = (filter) => queryFor(state.notifications.find((notification) =>
    String(notification._id) === String(filter._id) &&
    String(notification.userId) === String(filter.userId)
  ) || null);
  Notification.findOneAndUpdate = async (filter, update) => {
    const notification = state.notifications.find((item) =>
      String(item._id) === String(filter._id) &&
      String(item.userId) === String(filter.userId) &&
      item.readAt === null
    );
    if (notification) Object.assign(notification, update.$set);
    return notification || null;
  };
  Notification.countDocuments = async (filter) => state.notifications.filter(
    (item) => String(item.userId) === String(filter.userId)
  ).length;
  Notification.updateMany = async (filter, update) => {
    const unread = state.notifications.filter((item) =>
      String(item.userId) === String(filter.userId) && item.readAt === null
    );
    unread.forEach((item) => Object.assign(item, update.$set));
    return { modifiedCount: unread.length };
  };

  Tour.findOne = (filter) => queryFor(state.tours.find((tour) =>
    matchesIdOrSlug(tour, filter) && (filter.active === undefined || tour.active === filter.active)
  ) || null);
  Tour.aggregate = async (pipeline) => {
    const match = pipeline.find((stage) => stage.$match)?.$match || {};
    return state.catalogTours.filter((tour) => matchesIdOrSlug(tour, match));
  };
});

test("user APIs require a valid authenticated session", async () => {
  const response = await request("/api/user/profile");
  assert.equal(response.status, 401);

  const invalidPagination = await request("/api/user/bookings?page=0", { token: tokenFor(userAId) });
  assert.equal(invalidPagination.status, 400);
});

test("profile returns safe fields and updates only permitted profile fields", async () => {
  const token = tokenFor(userAId);
  const profile = await request("/api/user/profile", { token });
  const profileBody = await profile.json();
  assert.equal(profile.status, 200);
  assert.equal(profileBody.data.id, String(userAId));
  assert.equal(Object.hasOwn(profileBody.data, "passwordHash"), false);
  assert.equal(Object.hasOwn(profileBody.data, "role"), false);

  const forbidden = await request("/api/user/profile", {
    method: "PUT",
    token,
    body: { name: "Changed Name", role: "admin" },
  });
  assert.equal(forbidden.status, 400);
  assert.equal(state.users[0].role, "user");

  const updated = await request("/api/user/profile", {
    method: "PUT",
    token,
    body: { name: "Updated User", phone: "+1 555-1234", city: "Hunza" },
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).data.name, "Updated User");
  assert.equal(state.users[0].city, "Hunza");
});

test("booking creation uses trusted tour pricing and enforces availability and ownership", async () => {
  const token = tokenFor(userAId);
  const invalidFields = await request("/api/user/bookings", {
    method: "POST",
    token,
    body: { tourId: "test-valley-tour", travelDate: nextTravelDate, travelerCount: 2, price: 1, userId: String(userBId) },
  });
  assert.equal(invalidFields.status, 400);

  const unavailable = await request("/api/user/bookings", {
    method: "POST",
    token,
    body: { tourId: "test-valley-tour", travelDate: "2099-12-31", travelerCount: 1 },
  });
  assert.equal(unavailable.status, 400);
  const malformedDate = await request("/api/user/bookings", {
    method: "POST",
    token,
    body: { tourId: "test-valley-tour", travelDate: "2027-02-31", travelerCount: 1 },
  });
  assert.equal(malformedDate.status, 400);

  const created = await request("/api/user/bookings", {
    method: "POST",
    token,
    body: { tourId: "test-valley-tour", travelDate: nextTravelDate, travelerCount: 2 },
  });
  const body = await created.json();
  assert.equal(created.status, 201);
  assert.equal(body.data.unitPrice, 12500);
  assert.equal(body.data.totalPrice, 25000);
  assert.equal(body.data.userId, String(userAId));

  const otherBooking = bookingFor(userBId);
  state.bookings.push(otherBooking);
  const detail = await request(`/api/user/bookings/${otherBooking._id}`, { token });
  assert.equal(detail.status, 404);
});

test("booking seat limits, pagination, and invalid identifiers are enforced", async () => {
  state.bookings = [
    bookingFor(userAId, { travelerCount: 2, createdAt: new Date("2025-01-02") }),
    bookingFor(userAId, { travelerCount: 1, createdAt: new Date("2025-01-01") }),
    bookingFor(userBId),
  ];
  const page = await request("/api/user/bookings?page=2&limit=1", { token: tokenFor(userAId) });
  const pageBody = await page.json();
  assert.equal(page.status, 200);
  assert.deepEqual(pageBody.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
  assert.equal(pageBody.data.length, 1);
  assert.equal(pageBody.data[0].userId, String(userAId));

  const invalidId = await request("/api/user/bookings/not-an-id", { token: tokenFor(userAId) });
  assert.equal(invalidId.status, 400);
  const soldOut = await request("/api/user/bookings", {
    method: "POST",
    token: tokenFor(userAId),
    body: { tourId: "test-valley-tour", travelDate: nextTravelDate, travelerCount: 3 },
  });
  assert.equal(soldOut.status, 409);

  state.users[0].role = "admin";
  const adminBooking = await request("/api/user/bookings", {
    method: "POST",
    token: tokenFor(userAId),
    body: { tourId: "test-valley-tour", travelDate: nextTravelDate, travelerCount: 1 },
  });
  assert.equal(adminBooking.status, 403);
});

test("concurrent standalone booking attempts cannot exceed tour capacity", async () => {
  state.bookings = Array.from({ length: 4 }, (_, index) =>
    bookingFor(userBId, { travelerCount: 1, bookingReference: `TN-EXIST${index}` })
  );
  let aggregateCalls = 0;
  let releaseBarrier;
  const barrier = new Promise((resolve) => { releaseBarrier = resolve; });
  state.aggregateBarrier = async () => {
    aggregateCalls += 1;
    if (aggregateCalls === 2) releaseBarrier();
    await barrier;
  };
  const token = tokenFor(userAId);
  const body = { tourId: "test-valley-tour", travelDate: nextTravelDate, travelerCount: 1 };
  const responses = await Promise.all([
    request("/api/user/bookings", { method: "POST", token, body }),
    request("/api/user/bookings", { method: "POST", token, body }),
  ]);
  const statuses = responses.map((response) => response.status);
  const activeSeats = state.bookings
    .filter((booking) => ["Pending", "Confirmed", "Completed"].includes(booking.status))
    .reduce((sum, booking) => sum + booking.travelerCount, 0);

  assert.ok(statuses.every((status) => status === 201 || status === 409));
  assert.ok(statuses.filter((status) => status === 201).length <= 1);
  assert.ok(activeSeats <= state.tours[0].capacity);
});

test("saved tours are owner-scoped and duplicate additions are idempotent", async () => {
  const tokenA = tokenFor(userAId);
  const added = await request("/api/user/saved-tours/test-valley-tour", { method: "POST", token: tokenA });
  assert.equal(added.status, 200);
  await request("/api/user/saved-tours/test-valley-tour", { method: "POST", token: tokenA });
  assert.equal(state.users[0].savedTours.length, 1);

  const savedA = await request("/api/user/saved-tours?limit=1", { token: tokenA });
  const bodyA = await savedA.json();
  assert.equal(bodyA.data[0].id, String(tourId));
  assert.deepEqual(bodyA.pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });

  const savedB = await request("/api/user/saved-tours", { token: tokenFor(userBId) });
  assert.deepEqual((await savedB.json()).data, []);
  const invalid = await request("/api/user/saved-tours/not-valid!", { method: "POST", token: tokenA });
  assert.equal(invalid.status, 400);

  const removed = await request("/api/user/saved-tours/test-valley-tour", { method: "DELETE", token: tokenA });
  assert.equal(removed.status, 200);
  assert.equal(state.users[0].savedTours.length, 0);
});

test("notifications are owner-scoped and only the owner can mark them read", async () => {
  const own = notificationFor(userAId);
  const other = notificationFor(userBId);
  state.notifications = [own, other];
  const token = tokenFor(userAId);

  const page = await request("/api/user/notifications?page=1&limit=1", { token });
  const pageBody = await page.json();
  assert.equal(page.status, 200);
  assert.deepEqual(pageBody.pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });
  assert.equal(pageBody.data[0].id, String(own._id));
  assert.equal(Object.hasOwn(pageBody.data[0], "userId"), false);

  const forbidden = await request(`/api/user/notifications/${other._id}/read`, { method: "PATCH", token });
  assert.equal(forbidden.status, 404);
  const invalidId = await request("/api/user/notifications/not-an-id/read", { method: "PATCH", token });
  assert.equal(invalidId.status, 400);
  const marked = await request(`/api/user/notifications/${own._id}/read`, { method: "PATCH", token });
  assert.equal(marked.status, 200);
  assert.ok((await marked.json()).data.readAt);

  state.notifications.push(notificationFor(userAId));
  const allRead = await request("/api/user/notifications/read-all", { method: "PATCH", token });
  assert.equal(allRead.status, 200);
  assert.equal((await allRead.json()).data.updatedCount, 1);
  assert.equal(other.readAt, null);
});
