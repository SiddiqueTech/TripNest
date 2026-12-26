import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { getPublicCatalog } from "../../src/services/catalogApi.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("public catalog client loads all pages without sending an auth token", async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    requests.push({ path: requestUrl.pathname, page: requestUrl.searchParams.get("page"), authorization: options.headers.authorization });
    const page = Number(requestUrl.searchParams.get("page"));
    let response;

    if (requestUrl.pathname === "/api/tours") {
      response = page === 1
        ? { data: [{ id: "tour-1" }], pagination: { totalPages: 2 } }
        : { data: [{ id: "tour-2" }], pagination: { totalPages: 2 } };
    } else if (requestUrl.pathname === "/api/destinations") {
      response = { data: [{ id: "destination-1" }], pagination: { totalPages: 1 } };
    } else if (requestUrl.pathname === "/api/reviews") {
      response = { data: [{ id: "review-1" }], pagination: { totalPages: 1 } };
    } else {
      response = { data: [{ id: "category-1" }] };
    }

    return Response.json(response);
  };

  const catalog = await getPublicCatalog();

  assert.deepEqual(catalog.tours.map((tour) => tour.id), ["tour-1", "tour-2"]);
  assert.equal(catalog.destinations.length, 1);
  assert.equal(catalog.reviews.length, 1);
  assert.equal(catalog.categories.length, 1);
  assert.equal(requests.length, 5);
  assert.ok(requests.every((request) => request.authorization === undefined));
});

test("public catalog client surfaces API failures instead of substituting data", async () => {
  globalThis.fetch = async () => {
    throw new Error("offline");
  };

  await assert.rejects(getPublicCatalog(), /Could not reach the TripNest API/);
});
