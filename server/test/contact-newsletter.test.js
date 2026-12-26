import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-contact-newsletter-test-secret-73-variety";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { AuthSession },
  { ContactMessage },
  { Subscriber },
  { User },
  { env },
] = await Promise.all([
  import("../app.js"),
  import("../models/AuthSession.js"),
  import("../models/ContactMessage.js"),
  import("../models/Subscriber.js"),
  import("../models/User.js"),
  import("../config/env.js"),
]);

const adminId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
const state = { messages: [], subscribers: [], duplicateOnceEmail: null };
const originals = {
  authSessionExists: AuthSession.exists,
  userFindById: User.findById,
  contactCreate: ContactMessage.create,
  contactFind: ContactMessage.find,
  contactFindById: ContactMessage.findById,
  contactFindOneAndUpdate: ContactMessage.findOneAndUpdate,
  contactFindByIdAndDelete: ContactMessage.findByIdAndDelete,
  contactCountDocuments: ContactMessage.countDocuments,
  subscriberFind: Subscriber.find,
  subscriberFindOneAndUpdate: Subscriber.findOneAndUpdate,
  subscriberFindById: Subscriber.findById,
  subscriberFindByIdAndUpdate: Subscriber.findByIdAndUpdate,
  subscriberFindByIdAndDelete: Subscriber.findByIdAndDelete,
  subscriberCountDocuments: Subscriber.countDocuments,
};
let server;
let baseUrl;

function queryFor(value) {
  const query = {
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return query;
}

function listQuery(items) {
  let result = [...items];
  return {
    select() { return this; },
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
}

function matches(record, filter = {}) {
  for (const [field, expected] of Object.entries(filter)) {
    if (field === "$or") {
      if (!expected.some((clause) => matches(record, clause))) return false;
    } else if (expected instanceof RegExp) {
      if (!expected.test(String(record[field] || ""))) return false;
    } else if (expected && typeof expected === "object" && expected.$regex) {
      const regex = new RegExp(expected.$regex, expected.$options || "");
      if (!regex.test(String(record[field] || ""))) return false;
    } else if (String(record[field]) !== String(expected)) {
      return false;
    }
  }
  return true;
}

function tokenFor(id) {
  return jwt.sign({ sub: String(id) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    jwtid: `contact-test-${String(id)}`,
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

function messagePayload(overrides = {}) {
  return {
    name: "Visitor Example",
    email: "visitor@example.test",
    subject: "Trip information",
    message: "Please send details about the available trip dates.",
    ...overrides,
  };
}

function makeSubscriber(email, status = "subscribed") {
  return {
    _id: new mongoose.Types.ObjectId(),
    email,
    status,
    createdAt: new Date("2025-01-01"),
    updatedAt: new Date("2025-01-01"),
  };
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Object.assign(AuthSession, { exists: originals.authSessionExists });
  Object.assign(User, { findById: originals.userFindById });
  Object.assign(ContactMessage, {
    create: originals.contactCreate,
    find: originals.contactFind,
    findById: originals.contactFindById,
    findOneAndUpdate: originals.contactFindOneAndUpdate,
    findByIdAndDelete: originals.contactFindByIdAndDelete,
    countDocuments: originals.contactCountDocuments,
  });
  Object.assign(Subscriber, {
    find: originals.subscriberFind,
    findOneAndUpdate: originals.subscriberFindOneAndUpdate,
    findById: originals.subscriberFindById,
    findByIdAndUpdate: originals.subscriberFindByIdAndUpdate,
    findByIdAndDelete: originals.subscriberFindByIdAndDelete,
    countDocuments: originals.subscriberCountDocuments,
  });
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  state.messages = [];
  state.subscribers = [];
  state.duplicateOnceEmail = null;
  const users = [
    { _id: adminId, name: "Admin", email: "admin@example.test", role: "admin", accountStatus: "active", savedTours: [] },
    { _id: userId, name: "User", email: "user@example.test", role: "user", accountStatus: "active", savedTours: [] },
  ];
  AuthSession.exists = async () => true;
  User.findById = (id) => queryFor(users.find((user) => String(user._id) === String(id)) || null);

  ContactMessage.create = async (data) => {
    const message = {
      ...data,
      _id: new mongoose.Types.ObjectId(),
      status: "unread",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    state.messages.push(message);
    return message;
  };
  ContactMessage.find = (filter) => listQuery(state.messages.filter((message) => matches(message, filter)));
  ContactMessage.countDocuments = async (filter = {}) => state.messages.filter((message) => matches(message, filter)).length;
  ContactMessage.findById = (id) => queryFor(state.messages.find((message) => String(message._id) === String(id)) || null);
  ContactMessage.findOneAndUpdate = (filter, update) => {
    const message = state.messages.find((item) => matches(item, filter));
    if (message) Object.assign(message, update.$set);
    return queryFor(message || null);
  };
  ContactMessage.findByIdAndDelete = (id) => {
    const index = state.messages.findIndex((message) => String(message._id) === String(id));
    return queryFor(index < 0 ? null : state.messages.splice(index, 1)[0]);
  };

  Subscriber.find = (filter) => listQuery(state.subscribers.filter((subscriber) => matches(subscriber, filter)));
  Subscriber.countDocuments = async (filter = {}) => state.subscribers.filter((subscriber) => matches(subscriber, filter)).length;
  Subscriber.findOneAndUpdate = async (filter, update, options = {}) => {
    const email = filter.email;
    let subscriber = state.subscribers.find((item) => item.email === email);
    if (!subscriber && options.upsert) {
      subscriber = makeSubscriber(email, update.$set?.status || "subscribed");
      state.subscribers.push(subscriber);
      if (state.duplicateOnceEmail === email) {
        state.duplicateOnceEmail = null;
        const duplicateError = new Error("duplicate key");
        duplicateError.code = 11000;
        throw duplicateError;
      }
    } else if (!subscriber) {
      return null;
    }
    if (update.$set) Object.assign(subscriber, update.$set);
    subscriber.updatedAt = new Date();
    return subscriber;
  };
  Subscriber.findById = (id) => queryFor(state.subscribers.find((item) => String(item._id) === String(id)) || null);
  Subscriber.findByIdAndUpdate = (id, update) => {
    const subscriber = state.subscribers.find((item) => String(item._id) === String(id));
    if (subscriber) Object.assign(subscriber, update.$set, { updatedAt: new Date() });
    return queryFor(subscriber || null);
  };
  Subscriber.findByIdAndDelete = (id) => {
    const index = state.subscribers.findIndex((item) => String(item._id) === String(id));
    return queryFor(index < 0 ? null : state.subscribers.splice(index, 1)[0]);
  };
});

test("contact submission validates, normalizes, saves safely, and applies rate limits", async () => {
  const invalid = await request("/api/contact", { method: "POST", body: messagePayload({ email: "not-an-email" }) });
  assert.equal(invalid.status, 400);
  const forged = await request("/api/contact", { method: "POST", body: messagePayload({ status: "read", role: "admin" }) });
  assert.equal(forged.status, 400);

  const valid = await request("/api/contact", {
    method: "POST",
    body: messagePayload({
      name: "  Visitor Example ",
      email: "  Visitor@Example.Test ",
      subject: "  Trip information ",
      message: "  Please send details about the available trip dates.  ",
    }),
  });
  assert.equal(valid.status, 201);
  const responseBody = await valid.json();
  assert.equal(responseBody.ok, true);
  assert.match(responseBody.message, /received/);
  assert.deepEqual(
    { name: state.messages[0].name, email: state.messages[0].email, subject: state.messages[0].subject, status: state.messages[0].status },
    { name: "Visitor Example", email: "visitor@example.test", subject: "Trip information", status: "unread" }
  );
  assert.equal(Object.hasOwn(responseBody, "data"), false);

  for (let index = 0; index < 2; index += 1) {
    assert.equal((await request("/api/contact", { method: "POST", body: messagePayload() })).status, 201);
  }
  const limited = await request("/api/contact", { method: "POST", body: messagePayload() });
  assert.equal(limited.status, 429);

  const token = tokenFor(adminId);
  const inbox = await request("/api/admin/messages", { token });
  assert.equal(inbox.status, 200);
  const inboxBody = await inbox.json();
  assert.equal(inboxBody.pagination.total, 3);
  const selected = inboxBody.data[0];
  assert.equal(Object.hasOwn(selected, "message"), false);

  const detail = await request(`/api/admin/messages/${selected.id}`, { token });
  assert.equal((await detail.json()).data.message, state.messages.find((item) => String(item._id) === selected.id).message);
  const updated = await request(`/api/admin/messages/${selected.id}/status`, {
    method: "PATCH", token, body: { status: "read" },
  });
  assert.equal(updated.status, 200);
  assert.equal(state.messages.find((item) => String(item._id) === selected.id).status, "read");
  assert.equal((await request(`/api/admin/messages/${selected.id}`, { method: "DELETE", token })).status, 200);
});

test("newsletter subscription is idempotent and reactivates existing records", async () => {
  const first = await request("/api/newsletter/subscribe", {
    method: "POST", body: { email: "  News@Example.Test " },
  });
  const firstBody = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstBody.data.email, "news@example.test");
  assert.equal(state.subscribers.length, 1);

  const duplicate = await request("/api/newsletter/subscribe", {
    method: "POST", body: { email: "news@example.test" },
  });
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).data.id, firstBody.data.id);
  assert.equal(state.subscribers.length, 1);

  state.subscribers[0].status = "unsubscribed";
  const resubscribed = await request("/api/newsletter/subscribe", {
    method: "POST", body: { email: "News@Example.Test" },
  });
  assert.equal(resubscribed.status, 200);
  assert.equal((await resubscribed.json()).data.id, firstBody.data.id);
  assert.equal(state.subscribers.length, 1);
  assert.equal(state.subscribers[0].status, "subscribed");
});

test("public email-only unsubscribe is disabled without revealing subscriber existence", async () => {
  state.subscribers = [makeSubscriber("known@example.test", "subscribed")];
  const [knownResponse, unknownResponse] = await Promise.all([
    request("/api/newsletter/unsubscribe", {
      method: "POST", body: { email: "known@example.test" },
    }),
    request("/api/newsletter/unsubscribe", {
      method: "POST", body: { email: "unknown@example.test" },
    }),
  ]);
  const knownBody = await knownResponse.json();
  const unknownBody = await unknownResponse.json();

  assert.equal(knownResponse.status, 503);
  assert.equal(unknownResponse.status, 503);
  assert.deepEqual(knownBody, unknownBody);
  assert.deepEqual(knownBody, {
    ok: false,
    message: "Verified newsletter unsubscribe is temporarily unavailable. Please try again later.",
  });
  assert.deepEqual(
    state.subscribers.map(({ email, status }) => ({ email, status })),
    [{ email: "known@example.test", status: "subscribed" }]
  );

  const adminInbox = await request("/api/admin/subscribers", { token: tokenFor(adminId) });
  assert.equal(adminInbox.status, 200);
  const adminBody = await adminInbox.json();
  assert.equal(adminBody.data[0].email, "known@example.test");
  assert.equal(adminBody.data[0].status, "subscribed");
});

test("newsletter rejects invalid emails and recovers from concurrent duplicate-key inserts", async () => {
  const invalid = await request("/api/newsletter/subscribe", {
    method: "POST", body: { email: "invalid" },
  });
  assert.equal(invalid.status, 400);
  assert.equal((await request("/api/newsletter/unsubscribe", {
    method: "POST", body: { email: "invalid" },
  })).status, 400);

  state.duplicateOnceEmail = "race@example.test";
  const raced = await request("/api/newsletter/subscribe", {
    method: "POST", body: { email: "race@example.test" },
  });
  assert.equal(raced.status, 200);
  assert.equal(state.subscribers.filter((item) => item.email === "race@example.test").length, 1);
});

test("admin subscriber APIs enforce authorization, filtering, pagination and strict updates", async () => {
  state.subscribers = [
    makeSubscriber("a@example.test", "subscribed"),
    makeSubscriber("b@example.test", "unsubscribed"),
    makeSubscriber("other@sample.test", "subscribed"),
  ];
  assert.equal((await request("/api/admin/subscribers")).status, 401);
  assert.equal((await request("/api/admin/subscribers", { token: tokenFor(userId) })).status, 403);
  const token = tokenFor(adminId);

  const page = await request("/api/admin/subscribers?q=example.test&status=unsubscribed&page=1&limit=1", { token });
  const pageBody = await page.json();
  assert.equal(page.status, 200);
  assert.deepEqual(pageBody.pagination, { page: 1, limit: 1, total: 1, totalPages: 1 });
  assert.equal(pageBody.data[0].email, "b@example.test");
  assert.equal(Object.hasOwn(pageBody.data[0], "passwordHash"), false);

  const subscriberId = pageBody.data[0].id;
  const invalidUpdate = await request(`/api/admin/subscribers/${subscriberId}/status`, {
    method: "PATCH", token, body: { status: "subscribed", email: "forged@example.test" },
  });
  assert.equal(invalidUpdate.status, 400);
  const updated = await request(`/api/admin/subscribers/${subscriberId}/status`, {
    method: "PATCH", token, body: { status: "subscribed" },
  });
  assert.equal(updated.status, 200);
  assert.equal(state.subscribers.find((item) => String(item._id) === subscriberId).status, "subscribed");
  assert.equal((await request(`/api/admin/subscribers/${subscriberId}`, { token })).status, 200);
  assert.equal((await request(`/api/admin/subscribers/${subscriberId}`, { method: "DELETE", token })).status, 200);
  assert.equal(state.subscribers.length, 2);
});
