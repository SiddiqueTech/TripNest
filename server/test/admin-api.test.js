import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-admin-api-test-secret-with-enough-random-variety-73";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { AuthSession },
  { Booking },
  { Category },
  { ContactMessage },
  { Destination },
  { Review },
  { Tour },
  { User },
  { env },
] = await Promise.all([
  import("../app.js"),
  import("../models/AuthSession.js"),
  import("../models/Booking.js"),
  import("../models/Category.js"),
  import("../models/ContactMessage.js"),
  import("../models/Destination.js"),
  import("../models/Review.js"),
  import("../models/Tour.js"),
  import("../models/User.js"),
  import("../config/env.js"),
]);

const adminId = new mongoose.Types.ObjectId();
const otherAdminId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
const tourId = new mongoose.Types.ObjectId();
const categoryId = new mongoose.Types.ObjectId();
const destinationId = new mongoose.Types.ObjectId();
const bookingId = new mongoose.Types.ObjectId();
const reviewId = new mongoose.Types.ObjectId();
const messageId = new mongoose.Types.ObjectId();
const state = { users: [], tours: [], bookings: [], categories: [], reviews: [], messages: [], destinations: [] };
const models = [AuthSession, Booking, Category, ContactMessage, Destination, Review, Tour, User];
const originals = new Map();
for (const model of models) {
  originals.set(model, Object.fromEntries([
    "exists", "find", "findOne", "findById", "findByIdAndUpdate", "findOneAndUpdate",
    "findByIdAndDelete", "countDocuments", "aggregate", "create", "deleteOne", "save",
  ].filter((method) => typeof model[method] === "function").map((method) => [method, model[method]])));
}
let server;
let baseUrl;

function queryFor(value) {
  const query = {
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    populate() { return this; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return query;
}

function listQuery(items, populate = () => {}) {
  let result = [...items];
  const query = {
    select() { return this; },
    populate(path) { result = result.map((item) => populate(item, path)); return this; },
    sort(sort) {
      const [[field, direction]] = Object.entries(sort);
      result.sort((left, right) => direction * (
        left[field] > right[field] ? 1 : left[field] < right[field] ? -1 : 0
      ));
      return this;
    },
    skip(count) { result = result.slice(count); return this; },
    limit(count) { result = result.slice(0, count); return this; },
    lean() { return Promise.resolve(result); },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return query;
}

function tokenFor(id) {
  return jwt.sign({ sub: String(id) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    jwtid: `admin-test-${String(id)}`,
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

function matches(record, filter = {}) {
  for (const [field, expected] of Object.entries(filter)) {
    if (field === "$or") {
      if (!expected.some((clause) => matches(record, clause))) return false;
    } else if (expected instanceof RegExp) {
      if (!expected.test(String(record[field] || ""))) return false;
    } else if (expected && typeof expected === "object" && "$regex" in expected) {
      if (!new RegExp(expected.$regex, expected.$options || "").test(String(record[field] || ""))) return false;
    } else if (expected && typeof expected === "object" && "$in" in expected) {
      if (!expected.$in.includes(record[field])) return false;
    } else if (expected && typeof expected === "object" && "$ne" in expected) {
      if (String(record[field]) === String(expected.$ne)) return false;
    } else if (String(record[field]) !== String(expected)) {
      return false;
    }
  }
  return true;
}

function setStatus(model, collection, idField = "_id") {
  model.findById = (id) => queryFor(collection.find((item) => String(item[idField]) === String(id)) || null);
  model.findOneAndUpdate = (filter, update) => {
    const item = collection.find((record) => matches(record, filter));
    if (item) Object.assign(item, update.$set);
    return queryFor(item || null);
  };
}

function populatedBooking(booking, path) {
  if (path !== "userId") return booking;
  const user = state.users.find((item) => String(item._id) === String(booking.userId));
  return { ...booking, userId: user ? { ...user } : booking.userId };
}

function populatedTour(tour, path) {
  if (path === "destinationId") {
    const destination = state.destinations.find((item) => String(item._id) === String(tour.destinationId));
    return { ...tour, destinationId: destination || tour.destinationId };
  }
  if (path === "categoryId") {
    const category = state.categories.find((item) => String(item._id) === String(tour.categoryId));
    return { ...tour, categoryId: category || tour.categoryId };
  }
  return tour;
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  for (const [model, methods] of originals) Object.assign(model, methods);
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  const admin = {
    _id: adminId, name: "Admin One", email: "admin@example.test", passwordHash: "never-return",
    role: "admin", accountStatus: "active", phone: "", city: "", savedTours: [], createdAt: new Date("2025-01-01"),
  };
  const secondAdmin = {
    ...admin, _id: otherAdminId, name: "Admin Two", email: "admin2@example.test",
  };
  const traveler = {
    ...admin, _id: userId, name: "Traveler", email: "traveler@example.test", role: "user",
  };
  state.users = [admin, secondAdmin, traveler];
  state.categories = [{ _id: categoryId, name: "Mountains", slug: "mountains", description: "", active: true, createdAt: new Date() }];
  state.destinations = [{ _id: destinationId, name: "Hunza", country: "Pakistan", slug: "hunza" }];
  state.tours = [{
    _id: tourId, title: "Test tour", slug: "test-tour", destinationId, categoryId, category: "Mountains",
    price: 1000, capacity: 5, days: 3, active: true, featured: false, image: "/images/hunza.jpg",
    gallery: ["/images/hunza.jpg"], createdAt: new Date("2025-01-02"),
  }];
  state.bookings = [{
    _id: bookingId, bookingReference: "TN-TEST01", userId, tourId, tourTitle: "Test tour",
    travelDate: "2030-01-01", travelerCount: 1, unitPrice: 1000, totalPrice: 1000,
    status: "Pending", paymentStatus: "Pay later (pending)", createdAt: new Date("2025-02-01"),
  }];
  state.reviews = [{
    _id: reviewId, tourId, userId, bookingId, userName: "Traveler", rating: 5,
    comment: "A useful and detailed review.", status: "approved", createdAt: new Date(),
  }];
  state.messages = [{
    _id: messageId, name: "Visitor", email: "visitor@example.test", subject: "Question",
    message: "I would like to know more about this trip.", status: "unread", createdAt: new Date(),
  }];

  AuthSession.exists = async () => true;
  AuthSession.deleteMany = async () => ({ deletedCount: 1 });
  User.findById = (id) => queryFor(state.users.find((item) => String(item._id) === String(id)) || null);
  User.find = (filter) => listQuery(state.users.filter((item) => matches(item, filter)));
  User.countDocuments = async (filter = {}) => state.users.filter((item) => matches(item, filter)).length;
  User.findOneAndUpdate = (filter, update) => {
    const user = state.users.find((item) => matches(item, filter));
    if (user) Object.assign(user, update.$set);
    return queryFor(user || null);
  };

  Tour.find = (filter) => listQuery(state.tours.filter((item) => matches(item, filter)), populatedTour);
  Tour.findOne = (filter) => queryFor(state.tours.find((item) => matches(item, filter)) || null);
  Tour.countDocuments = async (filter = {}) => state.tours.filter((item) => matches(item, filter)).length;
  Tour.exists = async (filter) => state.tours.some((item) => matches(item, filter)) ? { _id: tourId } : null;
  Tour.deleteOne = async (filter) => {
    const index = state.tours.findIndex((item) => matches(item, filter));
    if (index < 0) return { deletedCount: 0 };
    state.tours.splice(index, 1);
    return { deletedCount: 1 };
  };

  Booking.find = (filter) => listQuery(state.bookings.filter((item) => matches(item, filter)), populatedBooking);
  Booking.findById = (id) => queryFor(state.bookings.find((item) => String(item._id) === String(id)) || null);
  Booking.countDocuments = async (filter = {}) => state.bookings.filter((item) => matches(item, filter)).length;
  Booking.aggregate = async () => {
    const groups = new Map();
    state.bookings.forEach((booking) => {
      const current = groups.get(booking.status) || { _id: booking.status, count: 0, total: 0 };
      current.count += 1;
      current.total += booking.totalPrice;
      groups.set(booking.status, current);
    });
    return [...groups.values()];
  };
  setStatus(Booking, state.bookings);

  Category.find = (filter) => listQuery(state.categories.filter((item) => matches(item, filter)));
  Category.findOne = (filter) => queryFor(state.categories.find((item) => matches(item, filter)) || null);
  Category.findById = (id) => queryFor(state.categories.find((item) => String(item._id) === String(id)) || null);
  Category.countDocuments = async (filter = {}) => state.categories.filter((item) => matches(item, filter)).length;
  Category.create = async (data) => {
    const category = { ...data, _id: new mongoose.Types.ObjectId(), toObject() { return { ...this }; } };
    state.categories.push(category);
    return category;
  };
  Category.deleteOne = async (filter) => {
    const index = state.categories.findIndex((item) => matches(item, filter));
    if (index < 0) return { deletedCount: 0 };
    state.categories.splice(index, 1);
    return { deletedCount: 1 };
  };

  Destination.findOne = (filter) => queryFor(state.destinations.find((item) => matches(item, filter)) || null);
  Destination.find = (filter) => listQuery(state.destinations.filter((item) => matches(item, filter)));
  Destination.findById = (id) => queryFor(state.destinations.find((item) => String(item._id) === String(id)) || null);
  Destination.countDocuments = async (filter = {}) => state.destinations.filter((item) => matches(item, filter)).length;
  Destination.create = async (data) => {
    const destination = { ...data, _id: new mongoose.Types.ObjectId(), toObject() { return { ...this }; } };
    state.destinations.push(destination);
    return destination;
  };
  Destination.findOneAndUpdate = (filter, update) => {
    const destination = state.destinations.find((item) => matches(item, filter));
    if (destination) Object.assign(destination, update.$set);
    return queryFor(destination || null);
  };
  Destination.deleteOne = async (filter) => {
    const index = state.destinations.findIndex((item) => matches(item, filter));
    if (index < 0) return { deletedCount: 0 };
    state.destinations.splice(index, 1);
    return { deletedCount: 1 };
  };

  Review.find = (filter) => listQuery(state.reviews.filter((item) => matches(item, filter)), (item, path) => {
    if (path !== "tourId") return item;
    return { ...item, tourId: state.tours.find((tour) => String(tour._id) === String(item.tourId)) || item.tourId };
  });
  Review.findById = (id) => queryFor(state.reviews.find((item) => String(item._id) === String(id)) || null);
  Review.countDocuments = async (filter = {}) => state.reviews.filter((item) => matches(item, filter)).length;
  setStatus(Review, state.reviews);
  Review.findByIdAndDelete = (id) => queryFor(state.reviews.splice(
    state.reviews.findIndex((item) => String(item._id) === String(id)), 1
  )[0] || null);

  ContactMessage.find = (filter) => listQuery(state.messages.filter((item) => matches(item, filter)));
  ContactMessage.findById = (id) => queryFor(state.messages.find((item) => String(item._id) === String(id)) || null);
  ContactMessage.countDocuments = async (filter = {}) => state.messages.filter((item) => matches(item, filter)).length;
  setStatus(ContactMessage, state.messages);
  ContactMessage.findByIdAndDelete = (id) => queryFor(state.messages.splice(
    state.messages.findIndex((item) => String(item._id) === String(id)), 1
  )[0] || null);
});

test("admin APIs require backend authentication and database-derived admin role", async () => {
  assert.equal((await request("/api/admin/dashboard/stats")).status, 401);
  assert.equal((await request("/api/admin/dashboard/stats", { token: tokenFor(userId) })).status, 403);
  const allowed = await request("/api/admin/dashboard/stats", { token: tokenFor(adminId) });
  assert.equal(allowed.status, 200);
});

test("admin tour listing validates pagination and blocks deletion with related records", async () => {
  const token = tokenFor(adminId);
  const page = await request("/api/admin/tours?page=1&limit=1&q=test&sort=title", { token });
  const pageBody = await page.json();
  assert.equal(page.status, 200);
  assert.deepEqual(pageBody.pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });
  assert.equal(pageBody.data[0].destination.name, "Hunza");
  assert.equal((await request("/api/admin/tours?page=0", { token })).status, 400);

  const conflict = await request(`/api/admin/tours/${tourId}`, { method: "DELETE", token });
  assert.equal(conflict.status, 409);
  assert.equal(state.tours.length, 1);
});

test("admin destinations support protected search, pagination, CRUD, and tour-safe deletion", async () => {
  const token = tokenFor(adminId);
  const list = await request("/api/admin/destinations?page=1&limit=1&q=hunza&status=all&sort=name", { token });
  const listBody = await list.json();
  assert.equal(list.status, 200);
  assert.deepEqual(listBody.pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });
  assert.equal(listBody.data[0].name, "Hunza");
  assert.equal((await request("/api/admin/destinations")).status, 401);
  assert.equal((await request("/api/admin/destinations?page=0", { token })).status, 400);

  const payload = {
    name: "Coastal Bay",
    slug: "coastal-bay",
    country: "Pakistan",
    description: "A peaceful coastal destination for relaxed weekend trips.",
    image: "/images/bali.jpg",
    gallery: ["/images/bali.jpg"],
    attractions: ["Old harbor"],
    bestTime: "October to March",
    active: true,
  };
  const created = await request("/api/admin/destinations", { method: "POST", token, body: payload });
  const createdBody = await created.json();
  assert.equal(created.status, 201);
  assert.equal(createdBody.data.name, payload.name);
  const createdId = createdBody.data.id;

  const massAssignment = await request("/api/admin/destinations", {
    method: "POST", token, body: { ...payload, role: "admin" },
  });
  assert.equal(massAssignment.status, 400);
  assert.equal(state.destinations.some((destination) => destination.role === "admin"), false);

  const detail = await request(`/api/admin/destinations/${createdId}`, { token });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).data.slug, payload.slug);

  const updated = await request(`/api/admin/destinations/${createdId}`, {
    method: "PUT", token, body: { name: "Coastal Bay Updated" },
  });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).data.slug, payload.slug);

  const invalidImage = await request("/api/admin/destinations", {
    method: "POST", token, body: { ...payload, name: "Unsafe Bay", slug: "unsafe-bay", image: "https://example.test/image.jpg" },
  });
  assert.equal(invalidImage.status, 400);

  const referencedDelete = await request(`/api/admin/destinations/${destinationId}`, {
    method: "DELETE", token,
  });
  assert.equal(referencedDelete.status, 409);

  const deleted = await request(`/api/admin/destinations/${createdId}`, { method: "DELETE", token });
  assert.equal(deleted.status, 200);
  assert.equal(state.destinations.some((destination) => String(destination._id) === createdId), false);
});

test("booking status endpoint enforces the existing transition workflow and strict body", async () => {
  const token = tokenFor(adminId);
  const changed = await request(`/api/admin/bookings/${bookingId}/status`, {
    method: "PATCH", token, body: { status: "Confirmed" },
  });
  assert.equal(changed.status, 200);
  assert.equal(state.bookings[0].status, "Confirmed");

  const forbiddenMutation = await request(`/api/admin/bookings/${bookingId}/status`, {
    method: "PATCH", token, body: { status: "Completed", totalPrice: 1, userId: String(adminId) },
  });
  assert.equal(forbiddenMutation.status, 400);
  assert.equal(state.bookings[0].totalPrice, 1000);

  state.bookings[0].status = "Completed";
  const terminal = await request(`/api/admin/bookings/${bookingId}/status`, {
    method: "PATCH", token, body: { status: "Cancelled" },
  });
  assert.equal(terminal.status, 409);
});

test("admin user status protects self and prevents administrator suspension", async () => {
  const token = tokenFor(adminId);
  const self = await request(`/api/admin/users/${adminId}/status`, {
    method: "PATCH", token, body: { status: "suspended" },
  });
  assert.equal(self.status, 409);

  const otherAdmin = await request(`/api/admin/users/${otherAdminId}/status`, {
    method: "PATCH", token, body: { status: "suspended" },
  });
  assert.equal(otherAdmin.status, 409);
  assert.equal(state.users[1].accountStatus, "active");

  const privateFields = await request("/api/admin/users", { token });
  assert.equal(Object.hasOwn((await privateFields.json()).data[0], "passwordHash"), false);
  assert.equal((await request("/api/admin/users/not-an-id", { token })).status, 400);
});

test("category deletion conflicts with tours and review/message statuses update only their status", async () => {
  const token = tokenFor(adminId);
  const createdCategory = await request("/api/admin/categories", {
    method: "POST",
    token,
    body: { name: "Coastal", slug: "coastal", description: "Coastal trips", active: true },
  });
  assert.equal(createdCategory.status, 201);
  assert.equal((await createdCategory.json()).data.slug, "coastal");
  const massAssignment = await request("/api/admin/categories", {
    method: "POST",
    token,
    body: { name: "Invalid", slug: "invalid", role: "admin" },
  });
  assert.equal(massAssignment.status, 400);

  const categoryConflict = await request(`/api/admin/categories/${categoryId}`, { method: "DELETE", token });
  assert.equal(categoryConflict.status, 409);
  assert.equal(state.categories.length, 2);

  const review = await request(`/api/admin/reviews/${reviewId}/status`, {
    method: "PATCH", token, body: { status: "hidden" },
  });
  assert.equal(review.status, 200);
  assert.equal(state.reviews[0].status, "hidden");

  const invalidMessageBody = await request(`/api/admin/messages/${messageId}/status`, {
    method: "PATCH", token, body: { status: "read", message: "overwritten" },
  });
  assert.equal(invalidMessageBody.status, 400);
  const message = await request(`/api/admin/messages/${messageId}/status`, {
    method: "PATCH", token, body: { status: "read" },
  });
  assert.equal(message.status, 200);
  assert.equal(state.messages[0].message, "I would like to know more about this trip.");

  const removedMessage = await request(`/api/admin/messages/${messageId}`, { method: "DELETE", token });
  assert.equal(removedMessage.status, 200);
  assert.equal(state.messages.length, 0);
});
