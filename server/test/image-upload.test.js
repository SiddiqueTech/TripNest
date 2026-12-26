import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { access, readFile, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import sharp from "sharp";

process.env.JWT_SECRET = "tripnest-image-upload-test-secret-with-enough-character-variety-43";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { AuthSession },
  { User },
  { env },
  { normalizeImage, storeImage },
] = await Promise.all([
  import("../app.js"),
  import("../models/AuthSession.js"),
  import("../models/User.js"),
  import("../config/env.js"),
  import("../utils/imageStorage.js"),
]);

const originalSessionExists = AuthSession.exists;
const originalUserFindById = User.findById;
const serverDirectory = fileURLToPath(new URL("..", import.meta.url));
const fixturePath = fileURLToPath(new URL("../../public/images/hunza.jpg", import.meta.url));
let server;
let baseUrl;
let savedPath;
let currentRole = "admin";
const userId = new mongoose.Types.ObjectId();

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  AuthSession.exists = async () => true;
  User.findById = () => ({
    select: async () => ({
      _id: userId,
      name: "Upload Test",
      email: "upload-test@example.test",
      role: currentRole,
      accountStatus: "active",
      phone: "",
      city: "",
      savedTours: [],
    }),
  });
});

after(async () => {
  AuthSession.exists = originalSessionExists;
  User.findById = originalUserFindById;
  if (savedPath) {
    await unlink(savedPath);
  }
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

function tokenForUser() {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    jwtid: "test-upload-session",
  });
}

async function upload(pathname, buffer, { token, mime = "application/octet-stream", filename = "untrusted-name.bin" } = {}) {
  const form = new FormData();
  form.append("image", new Blob([buffer], { type: mime }), filename);
  return fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: form,
  });
}

test("uploads require authentication and admin authorization before parsing files", async () => {
  const image = await readFile(fixturePath);
  const unauthenticated = await upload("/api/uploads/tours", image);
  assert.equal(unauthenticated.status, 401);

  currentRole = "user";
  const forbidden = await upload("/api/uploads/destinations", image, { token: tokenForUser() });
  assert.equal(forbidden.status, 403);
  currentRole = "admin";
});

test("valid JPEG content is re-encoded and stored at a generated relative path", async () => {
  const image = await readFile(fixturePath);
  const response = await upload("/api/uploads/tours", image, {
    token: tokenForUser(),
    mime: "text/plain",
    filename: "..\\..\\unsafe.jpg",
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.data.path, /^\/uploads\/tours\/[a-f\d]{32}\.jpg$/);
  assert.equal(body.data.contentType, "image/jpeg");

  savedPath = path.resolve(serverDirectory, `.${body.data.path}`);
  assert.ok(savedPath.startsWith(path.resolve(serverDirectory, "uploads", "tours") + path.sep));
  const stored = await readFile(savedPath);
  const metadata = await sharp(stored).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.equal(await access(savedPath).then(() => true), true);

  const served = await fetch(`${baseUrl}${body.data.path}`);
  assert.equal(served.status, 200);
  assert.match(served.headers.get("content-type"), /^image\/jpeg/);
  assert.equal(served.headers.get("cross-origin-resource-policy"), "cross-origin");

  await unlink(savedPath);
  savedPath = undefined;
});

test("destination uploads are stored only under the destinations folder", async () => {
  const image = await readFile(fixturePath);
  const response = await upload("/api/uploads/destinations", image, {
    token: tokenForUser(),
    mime: "image/jpeg",
    filename: "destination.jpg",
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.data.path, /^\/uploads\/destinations\/[a-f\d]{32}\.jpg$/);
  savedPath = path.resolve(serverDirectory, `.${body.data.path}`);
  assert.ok(savedPath.startsWith(path.resolve(serverDirectory, "uploads", "destinations") + path.sep));
  assert.ok(await access(savedPath).then(() => true));

  await unlink(savedPath);
  savedPath = undefined;
});

test("invalid image content and oversized uploads are rejected without stored files", async () => {
  const invalid = await upload(
    "/api/uploads/tours",
    Buffer.from("not an image"),
    { token: tokenForUser(), mime: "image/jpeg", filename: "image.jpg" }
  );
  assert.equal(invalid.status, 400);

  const oversized = await upload(
    "/api/uploads/destinations",
    Buffer.alloc(5 * 1024 * 1024 + 1),
    { token: tokenForUser(), mime: "image/png", filename: "large.png" }
  );
  assert.equal(oversized.status, 413);

  const uploadRoot = path.resolve(serverDirectory, "uploads");
  const files = await Promise.all(
    ["tours", "destinations"].map((folder) =>
      readdir(path.join(uploadRoot, folder))
    )
  );
  assert.deepEqual(files, [[".gitkeep"], [".gitkeep"]]);
});

test("storage rejects path traversal folder names and image decoding enforces a real format", async () => {
  await assert.rejects(() => storeImage("../tours", Buffer.from("x")), {
    statusCode: 400,
  });
  await assert.rejects(() => normalizeImage(Buffer.from("GIF89a")), {
    statusCode: 400,
  });
});

test("valid PNG and WebP content is accepted based on decoded format", async () => {
  const source = await readFile(fixturePath);
  const png = await sharp(source).resize(32, 32).png().toBuffer();
  const webp = await sharp(source).resize(32, 32).webp().toBuffer();

  const normalizedPng = await normalizeImage(png);
  const normalizedWebp = await normalizeImage(webp);

  assert.equal(normalizedPng.extension, ".png");
  assert.equal(normalizedPng.contentType, "image/png");
  assert.equal((await sharp(normalizedPng.buffer).metadata()).format, "png");
  assert.equal(normalizedWebp.extension, ".webp");
  assert.equal(normalizedWebp.contentType, "image/webp");
  assert.equal((await sharp(normalizedWebp.buffer).metadata()).format, "webp");
});
