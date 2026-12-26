import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { imagePathSchema } from "../validators/adminTour.js";
import { resolveApiBaseUrl, resolveImageUrl, revokeApiSessionSafely } from "../../src/services/api.js";

process.env.JWT_SECRET = "tripnest-security-fixes-test-secret-with-enough-character-variety-61";
process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");
let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("image paths accept approved relative paths and reject external or traversing paths", () => {
  for (const imagePath of ["/images/hunza.jpg", "/uploads/tours/0123456789abcdef0123456789abcdef.webp"]) {
    assert.equal(imagePathSchema.safeParse(imagePath).success, true);
  }

  for (const imagePath of [
    "https://images.example/hunza.jpg",
    "data:image/jpeg;base64,AAAA",
    "C:\\images\\hunza.jpg",
    "/var/www/hunza.jpg",
    "/uploads/tours/../destinations/hunza.jpg",
    "/uploads/tours/.. /destinations/hunza.jpg",
    "/uploads/tours/%2e%2e/destinations/hunza.jpg",
  ]) {
    assert.equal(imagePathSchema.safeParse(imagePath).success, false, imagePath);
  }
});

test("API URL configuration preserves development fallback and secures production origins", () => {
  assert.equal(resolveApiBaseUrl(undefined, false), "http://localhost:5000/api");
  assert.equal(resolveApiBaseUrl("", false), "http://localhost:5000/api");
  assert.throws(
    () => resolveApiBaseUrl(undefined, true),
    /must be configured in production/
  );
  assert.throws(
    () => resolveApiBaseUrl("   ", true),
    /must be configured in production/
  );

  assert.equal(resolveApiBaseUrl("http://localhost:5000/api", true), "http://localhost:5000/api");
  assert.equal(resolveApiBaseUrl("http://127.0.0.1:5000/api", true), "http://127.0.0.1:5000/api");
  assert.equal(resolveApiBaseUrl("https://api.tripnest.example/api", true), "https://api.tripnest.example/api");
  assert.equal(resolveApiBaseUrl("http://localhost:5000/api", false), "http://localhost:5000/api");
  assert.throws(
    () => resolveApiBaseUrl("http://api.tripnest.example/api", true),
    /must use HTTPS in production/
  );
});

test("uploaded image paths resolve to the API origin while legacy paths remain frontend-relative", () => {
  assert.equal(
    resolveImageUrl("/uploads/tours/0123456789abcdef0123456789abcdef.jpg"),
    "http://localhost:5000/uploads/tours/0123456789abcdef0123456789abcdef.jpg"
  );
  assert.equal(resolveImageUrl("/images/hunza.jpg"), "/images/hunza.jpg");
});

test("logout revocation failures invoke the non-blocking failure handler", async () => {
  const originalFetch = globalThis.fetch;
  let failureHandled = false;
  globalThis.fetch = async () => {
    throw new Error("transport failure");
  };
  try {
    await revokeApiSessionSafely("test-session-token", () => {
      failureHandled = true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(failureHandled, true);
});

test("404 responses do not reflect paths or query-string values", async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route?token=must-not-be-reflected`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.deepEqual(body, { ok: false, message: "Route not found." });
  assert.equal(JSON.stringify(body).includes("must-not-be-reflected"), false);
});
