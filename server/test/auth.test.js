import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "tripnest-unit-test-secret-with-enough-random-characters-94a";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { User },
  { AuthSession },
  { PasswordReset },
  { requireAdmin },
  { assertStrongJwtSecret, env },
] = await Promise.all([
    import("../app.js"),
    import("../models/User.js"),
    import("../models/AuthSession.js"),
    import("../models/PasswordReset.js"),
    import("../middleware/auth.js"),
    import("../config/env.js"),
  ]);

const state = { users: [], sessions: [], resets: [] };
const originalMethods = {
  userFindOne: User.findOne,
  userFindById: User.findById,
  userCreate: User.create,
  userUpdateOne: User.updateOne,
  sessionCreate: AuthSession.create,
  sessionExists: AuthSession.exists,
  sessionDeleteOne: AuthSession.deleteOne,
  sessionDeleteMany: AuthSession.deleteMany,
  resetUpdateMany: PasswordReset.updateMany,
  resetCreate: PasswordReset.create,
  resetFindOne: PasswordReset.findOne,
  resetFindOneAndUpdate: PasswordReset.findOneAndUpdate,
};

let server;
let baseUrl;

function queryFor(value) {
  return {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function findUser(filter) {
  return state.users.find((user) => {
    if (filter.email && user.email !== filter.email) return false;
    if (filter._id && String(user._id) !== String(filter._id)) return false;
    if (filter.accountStatus && user.accountStatus !== filter.accountStatus) return false;
    return true;
  }) || null;
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Object.assign(User, {
    findOne: originalMethods.userFindOne,
    findById: originalMethods.userFindById,
    create: originalMethods.userCreate,
    updateOne: originalMethods.userUpdateOne,
  });
  Object.assign(AuthSession, {
    create: originalMethods.sessionCreate,
    exists: originalMethods.sessionExists,
    deleteOne: originalMethods.sessionDeleteOne,
    deleteMany: originalMethods.sessionDeleteMany,
  });
  Object.assign(PasswordReset, {
    updateMany: originalMethods.resetUpdateMany,
    create: originalMethods.resetCreate,
    findOne: originalMethods.resetFindOne,
    findOneAndUpdate: originalMethods.resetFindOneAndUpdate,
  });
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  state.users = [];
  state.sessions = [];
  state.resets = [];

  User.findOne = (filter) => queryFor(findUser(filter));
  User.findById = (id) => queryFor(findUser({ _id: id }));
  User.create = async (data) => {
    const user = new User(data);
    state.users.push(user);
    return user;
  };
  User.updateOne = async (filter, update) => {
    const user = findUser({ _id: filter._id });
    if (user) Object.assign(user, update.$set);
    return { acknowledged: true, modifiedCount: user ? 1 : 0 };
  };
  AuthSession.create = async (data) => {
    const session = { ...data, userId: String(data.userId) };
    state.sessions.push(session);
    return session;
  };
  AuthSession.exists = async (filter) =>
    state.sessions.some(
      (session) =>
        session.tokenId === filter.tokenId &&
        session.userId === String(filter.userId) &&
        session.expiresAt > filter.expiresAt.$gt
    );
  AuthSession.deleteOne = async (filter) => {
    state.sessions = state.sessions.filter(
      (session) =>
        session.tokenId !== filter.tokenId || session.userId !== String(filter.userId)
    );
    return { acknowledged: true, deletedCount: 1 };
  };
  AuthSession.deleteMany = async (filter) => {
    state.sessions = state.sessions.filter(
      (session) => session.userId !== String(filter.userId)
    );
    return { acknowledged: true, deletedCount: 0 };
  };
  PasswordReset.updateMany = async () => ({ acknowledged: true, modifiedCount: 0 });
  PasswordReset.create = async (data) => {
    state.resets.push(data);
    return data;
  };
  PasswordReset.findOne = (filter) =>
    queryFor(
      state.resets.find(
        (reset) =>
          reset.email === filter.email &&
          reset.usedAt === null &&
          reset.expiresAt > filter.expiresAt.$gt
      ) || null
    );
  PasswordReset.findOneAndUpdate = async (filter, update) => {
    const reset = state.resets.find(
      (item) =>
        String(item._id) === String(filter._id) &&
        item.usedAt === null &&
        item.expiresAt > filter.expiresAt.$gt
    );
    if (reset) Object.assign(reset, update.$set);
    return reset || null;
  };
});

async function post(path, body, token) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

test("registration validates input, forces the user role, and omits the password hash", async () => {
  const invalid = await post("/api/auth/register", {
    name: "A",
    email: "not-an-email",
    password: "short",
    confirmPassword: "different",
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).message, "Request validation failed.");

  const response = await post("/api/auth/register", {
    name: "A TripNest User",
    email: "PERSON@example.com",
    password: "travel123",
    confirmPassword: "travel123",
    role: "admin",
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.user.role, "user");
  assert.equal(body.user.email, "person@example.com");
  assert.equal(Object.hasOwn(body.user, "passwordHash"), false);
  assert.equal(await bcrypt.compare("travel123", state.users[0].passwordHash), true);
  assert.equal(state.sessions.length, 1);
});

test("login issues a signed JWT and rejects invalid credentials uniformly", async () => {
  const passwordHash = await bcrypt.hash("travel123", 4);
  const user = new User({
    name: "Existing User",
    email: "existing@example.com",
    passwordHash,
    role: "user",
  });
  state.users.push(user);

  const valid = await post("/api/auth/login", {
    email: "EXISTING@example.com",
    password: "travel123",
  });
  const validBody = await valid.json();
  assert.equal(valid.status, 200);
  assert.equal(jwt.verify(validBody.token, env.jwtSecret, { algorithms: ["HS256"] }).sub, String(user._id));
  assert.equal(Object.hasOwn(validBody.user, "passwordHash"), false);

  const invalid = await post("/api/auth/login", {
    email: "existing@example.com",
    password: "wrongpass1",
  });
  assert.equal(invalid.status, 401);
  assert.equal((await invalid.json()).message, "Invalid email or password.");

  const missing = await post("/api/auth/login", {
    email: "missing@example.com",
    password: "wrongpass1",
  });
  assert.equal(missing.status, 401);
  assert.equal((await missing.json()).message, "Invalid email or password.");
});

test("JWT verification protects /me and logout invalidates the session", async () => {
  const user = new User({
    name: "Token User",
    email: "token@example.com",
    passwordHash: await bcrypt.hash("travel123", 4),
    role: "user",
  });
  state.users.push(user);

  const loginResponse = await post("/api/auth/login", {
    email: user.email,
    password: "travel123",
  });
  const { token } = await loginResponse.json();

  const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(meResponse.status, 200);
  assert.equal((await meResponse.json()).user.id, String(user._id));

  const tamperedResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: `Bearer ${token.slice(0, -1)}x` },
  });
  assert.equal(tamperedResponse.status, 401);

  const logoutResponse = await post("/api/auth/logout", {}, token);
  assert.equal(logoutResponse.status, 200);
  const revokedResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(revokedResponse.status, 401);
});

test("admin authorization denies unauthenticated and normal users", () => {
  let nextError;
  requireAdmin({}, {}, (error) => {
    nextError = error;
  });
  assert.equal(nextError.statusCode, 401);

  nextError = undefined;
  requireAdmin({ user: { role: "user" } }, {}, (error) => {
    nextError = error;
  });
  assert.equal(nextError.statusCode, 403);

  let continued = false;
  requireAdmin({ user: { role: "admin" } }, {}, (error) => {
    assert.equal(error, undefined);
    continued = true;
  });
  assert.equal(continued, true);
});

test("password reset requests do not reveal account existence or the reset code", async () => {
  state.users.push(new User({
    name: "Reset User",
    email: "reset@example.com",
    passwordHash: "not-used-by-this-request",
    role: "user",
  }));

  const known = await post("/api/auth/password-reset/request", { email: "reset@example.com" });
  const knownBody = await known.json();
  assert.equal(known.status, 202);
  assert.equal(state.resets.length, 1);
  assert.match(state.resets[0].codeHash, /^[a-f\d]{64}$/i);
  assert.equal(JSON.stringify(knownBody).includes(state.resets[0].codeHash), false);

  const unknown = await post("/api/auth/password-reset/request", { email: "missing@example.com" });
  const unknownBody = await unknown.json();
  assert.equal(unknown.status, known.status);
  assert.deepEqual(unknownBody, knownBody);
  assert.equal(state.resets.length, 1);
});

test("password reset confirmation consumes the code and invalidates active sessions", async () => {
  const user = new User({
    name: "Reset User",
    email: "reset-confirm@example.com",
    passwordHash: await bcrypt.hash("oldpass123", 4),
    role: "user",
  });
  state.users.push(user);

  const code = "c".repeat(64);
  const now = new Date();
  state.resets.push({
    _id: "reset-record",
    email: user.email,
    codeHash: createHash("sha256").update(code).digest("hex"),
    expiresAt: new Date(now.getTime() + 60_000),
    usedAt: null,
    createdAt: now,
  });
  state.sessions.push({ tokenId: "active-session", userId: String(user._id), expiresAt: new Date(Date.now() + 60_000) });

  const response = await post("/api/auth/password-reset/confirm", {
    email: user.email,
    code,
    newPassword: "newpass456",
    confirmPassword: "newpass456",
  });
  assert.equal(response.status, 200);
  assert.equal(await bcrypt.compare("newpass456", user.passwordHash), true);
  assert.equal(state.resets[0].usedAt instanceof Date, true);
  assert.equal(state.sessions.length, 0);

  const reused = await post("/api/auth/password-reset/confirm", {
    email: user.email,
    code,
    newPassword: "another789",
    confirmPassword: "another789",
  });
  assert.equal(reused.status, 400);
});

test("JWT secret configuration rejects missing and weak values", () => {
  assert.throws(() => assertStrongJwtSecret(""), /JWT_SECRET must be a strong random value/);
  assert.throws(() => assertStrongJwtSecret("a".repeat(64)), /JWT_SECRET must be a strong random value/);
  assert.doesNotThrow(() => assertStrongJwtSecret(env.jwtSecret));
});
