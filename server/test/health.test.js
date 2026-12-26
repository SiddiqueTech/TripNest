import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-health-test-secret-with-enough-random-characters-631";
process.env.NODE_ENV = "test";

const { default: app } = await import("../app.js");
let server;
let baseUrl;
const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");

function setReadyState(value) {
  Object.defineProperty(mongoose.connection, "readyState", {
    configurable: true,
    value,
  });
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (originalReadyState) {
    Object.defineProperty(mongoose.connection, "readyState", originalReadyState);
  } else {
    delete mongoose.connection.readyState;
  }
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("liveness stays successful while MongoDB is disconnected and returns safe details", async () => {
  setReadyState(0);

  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.service, "tripnest-api");
  assert.equal(body.database, "disconnected");
  assert.equal(Object.hasOwn(body, "stack"), false);
  assert.equal(Object.hasOwn(body, "uri"), false);
  assert.equal(Object.hasOwn(body, "host"), false);
});

test("readiness returns service unavailable while MongoDB is disconnected", async () => {
  setReadyState(0);

  const response = await fetch(`${baseUrl}/api/health/ready`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.deepEqual(body, {
    ok: false,
    ready: false,
    message: "Service is temporarily unavailable.",
  });
});

test("readiness succeeds when MongoDB is connected", async () => {
  setReadyState(1);

  const response = await fetch(`${baseUrl}/api/health/ready`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    ready: true,
    message: "Service is ready.",
  });
});
