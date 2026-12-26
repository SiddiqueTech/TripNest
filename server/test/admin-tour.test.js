import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-admin-tour-test-secret-with-enough-character-variety-63";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { AuthSession },
  { User },
  { Tour },
  { Destination },
  { Category },
  { env },
] = await Promise.all([
  import("../app.js"),
  import("../models/AuthSession.js"),
  import("../models/User.js"),
  import("../models/Tour.js"),
  import("../models/Destination.js"),
  import("../models/Category.js"),
  import("../config/env.js"),
]);

const originals = {
  sessionExists: AuthSession.exists,
  userFindById: User.findById,
  tourCreate: Tour.create,
  tourFindOne: Tour.findOne,
  destinationFindOne: Destination.findOne,
  categoryFindOne: Category.findOne,
};
const state = { role: "admin", tour: null, createCount: 0 };
const destination = { _id: new mongoose.Types.ObjectId() };
const category = { _id: new mongoose.Types.ObjectId(), name: "Mountains" };
const adminId = new mongoose.Types.ObjectId();
let server;
let baseUrl;

function queryFor(value) {
  return {
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function token() {
  return jwt.sign({ sub: String(adminId) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    jwtid: "admin-tour-test-session",
  });
}

function tourPayload(overrides = {}) {
  return {
    title: "Test Mountain Tour",
    slug: "test-mountain-tour",
    destinationId: "hunza",
    category: "Mountains",
    shortDescription: "A short mountain escape.",
    description: "A longer description for an unforgettable mountain escape.",
    image: "/uploads/tours/0123456789abcdef0123456789abcdef.jpg",
    gallery: ["/uploads/tours/0123456789abcdef0123456789abcdef.jpg"],
    price: 25000,
    days: 3,
    capacity: 12,
    international: false,
    itinerary: [],
    inclusions: [],
    exclusions: [],
    availableDates: [],
    featured: false,
    active: true,
    ...overrides,
  };
}

async function post(pathname, body, authToken = token()) {
  return fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  AuthSession.exists = async () => true;
  User.findById = () => ({
    select: async () => ({
      _id: adminId,
      name: "TripNest Admin",
      email: "admin@example.test",
      role: state.role,
      accountStatus: "active",
      phone: "",
      city: "",
      savedTours: [],
    }),
  });
  Destination.findOne = (filter) => {
    state.destinationFilter = filter;
    return queryFor(destination);
  };
  Category.findOne = (filter) => {
    state.categoryFilter = filter;
    return queryFor(category);
  };
  Tour.create = async (data) => {
    state.createCount += 1;
    state.tour = {
      ...data,
      _id: new mongoose.Types.ObjectId(),
      toObject() {
        return { ...data, _id: this._id };
      },
    };
    return state.tour;
  };
  Tour.findOne = (filter) => {
    state.tourFilter = filter;
    return queryFor(state.tour);
  };
});

after(async () => {
  AuthSession.exists = originals.sessionExists;
  User.findById = originals.userFindById;
  Tour.create = originals.tourCreate;
  Tour.findOne = originals.tourFindOne;
  Destination.findOne = originals.destinationFindOne;
  Category.findOne = originals.categoryFindOne;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  state.role = "admin";
  state.tour = null;
  state.createCount = 0;
  state.destinationFilter = null;
  state.categoryFilter = null;
});

test("admin tour creation resolves existing references and returns relative image paths", async () => {
  const response = await post("/api/admin/tours", tourPayload());
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.slug, "test-mountain-tour");
  assert.equal(body.data.destinationId, String(destination._id));
  assert.equal(body.data.categoryId, String(category._id));
  assert.equal(body.data.image, "/uploads/tours/0123456789abcdef0123456789abcdef.jpg");
  assert.deepEqual(state.destinationFilter, { slug: "hunza" });
  assert.ok(state.categoryFilter.$or.some((entry) => entry.slug === "mountains"));
  assert.equal(state.createCount, 1);
});

test("admin tour updates preserve the submitted existing image path", async () => {
  const existing = {
    _id: new mongoose.Types.ObjectId(),
    ...tourPayload({ slug: "existing-tour", image: "/images/hunza.jpg" }),
    toObject() {
      const { save: _save, toObject: _toObject, ...data } = this;
      return data;
    },
    async save() {
      this.saved = true;
    },
  };
  state.tour = existing;

  const response = await fetch(`${baseUrl}/api/admin/tours/existing-tour`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token()}`,
    },
    body: JSON.stringify(tourPayload({ slug: "existing-tour", image: "/images/hunza.jpg" })),
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(state.tourFilter.slug, "existing-tour");
  assert.equal(existing.image, "/images/hunza.jpg");
  assert.equal(existing.saved, true);
  assert.equal(body.data.image, "/images/hunza.jpg");
});

test("admin tour endpoints reject unauthenticated and non-admin callers", async () => {
  const unauthenticated = await post("/api/admin/tours", tourPayload(), null);
  assert.equal(unauthenticated.status, 401);

  state.role = "user";
  const forbidden = await post("/api/admin/tours", tourPayload());
  assert.equal(forbidden.status, 403);
  assert.equal(state.createCount, 0);
});

test("invalid tour payloads are rejected before creating records", async () => {
  const response = await post("/api/admin/tours", tourPayload({
    image: "data:image/jpeg;base64,AAAA",
    price: "25000",
  }));
  assert.equal(response.status, 400);
  assert.equal(state.createCount, 0);
});
