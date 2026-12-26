import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";

process.env.JWT_SECRET = "tripnest-public-api-test-secret-with-sufficient-character-variety-7";
process.env.NODE_ENV = "test";

const [
  { default: app },
  { Tour },
  { Destination },
  { Category },
  { Review },
] = await Promise.all([
  import("../app.js"),
  import("../models/Tour.js"),
  import("../models/Destination.js"),
  import("../models/Category.js"),
  import("../models/Review.js"),
]);

const state = {
  tourResult: [],
  destinationResult: [],
  destinationDetail: null,
  categoryResult: [],
  reviewResult: [],
  tourPipelines: [],
  destinationPipelines: [],
  categoryPipelines: [],
  reviewPipelines: [],
};
const originalMethods = {
  tourAggregate: Tour.aggregate,
  destinationAggregate: Destination.aggregate,
  destinationFindOne: Destination.findOne,
  categoryAggregate: Category.aggregate,
  reviewAggregate: Review.aggregate,
};

let server;
let baseUrl;

function queryFor(value) {
  return {
    lean() {
      return Promise.resolve(value);
    },
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function makeTour() {
  const destinationId = new mongoose.Types.ObjectId();
  const categoryId = new mongoose.Types.ObjectId();
  return {
    _id: new mongoose.Types.ObjectId(),
    title: "Hunza Valley",
    slug: "hunza-valley",
    destinationId,
    categoryId,
    category: "Mountains",
    shortDescription: "A mountain escape.",
    description: "Explore a beautiful mountain valley and its surrounding scenery.",
    image: "/images/hunza.jpg",
    gallery: ["/images/hunza.jpg", "/images/skardu.jpg"],
    price: 45000,
    days: 5,
    capacity: 20,
    international: false,
    itinerary: [],
    inclusions: [],
    exclusions: [],
    availableDates: ["2099-06-01"],
    availability: [{ date: "2099-06-01", seatsLeft: 20 }],
    featured: true,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-02T00:00:00.000Z"),
    rating: 4.7,
    reviewCount: 3,
    location: "Hunza, Pakistan",
    destination: {
      _id: destinationId,
      slug: "hunza",
      name: "Hunza",
      country: "Pakistan",
      description: "A high mountain valley.",
      image: "/images/hunza.jpg",
      gallery: ["/images/hunza.jpg"],
      attractions: ["Attabad Lake"],
      bestTime: "April to October",
    },
    categoryInfo: {
      _id: categoryId,
      slug: "mountains",
      name: "Mountains",
      description: "Mountain trips.",
    },
  };
}

function facet(data = [], total = data.length) {
  return [{ data, metadata: total ? [{ total }] : [] }];
}

async function get(path) {
  return fetch(`${baseUrl}${path}`);
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  Tour.aggregate = originalMethods.tourAggregate;
  Destination.aggregate = originalMethods.destinationAggregate;
  Destination.findOne = originalMethods.destinationFindOne;
  Category.aggregate = originalMethods.categoryAggregate;
  Review.aggregate = originalMethods.reviewAggregate;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

beforeEach(() => {
  state.tourResult = [];
  state.destinationResult = [];
  state.destinationDetail = null;
  state.categoryResult = [];
  state.reviewResult = [];
  state.tourPipelines = [];
  state.destinationPipelines = [];
  state.categoryPipelines = [];
  state.reviewPipelines = [];

  Tour.aggregate = async (pipeline) => {
    state.tourPipelines.push(pipeline);
    return state.tourResult;
  };
  Destination.aggregate = async (pipeline) => {
    state.destinationPipelines.push(pipeline);
    return state.destinationResult;
  };
  Destination.findOne = (filter) => {
    state.destinationFindOneFilter = filter;
    return queryFor(state.destinationDetail);
  };
  Category.aggregate = async (pipeline) => {
    state.categoryPipelines.push(pipeline);
    return state.categoryResult;
  };
  Review.aggregate = async (pipeline) => {
    state.reviewPipelines.push(pipeline);
    return state.reviewResult;
  };
});

test("tour list paginates and preserves frontend-compatible and image fields", async () => {
  const tour = makeTour();
  state.tourResult = facet([tour], 7);

  const response = await get("/api/tours?page=2&limit=3");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data[0].id, String(tour._id));
  assert.equal(body.data[0].category, "Mountains");
  assert.equal(body.data[0].destinationId, String(tour.destinationId));
  assert.equal(body.data[0].destination.id, String(tour.destination._id));
  assert.equal(body.data[0].categoryInfo.slug, "mountains");
  assert.equal(body.data[0].location, "Hunza, Pakistan");
  assert.equal(body.data[0].rating, 4.7);
  assert.equal(body.data[0].reviewCount, 3);
  assert.deepEqual(body.data[0].gallery, ["/images/hunza.jpg", "/images/skardu.jpg"]);
  assert.deepEqual(body.pagination, { page: 2, limit: 3, total: 7, totalPages: 3 });

  const facetStage = state.tourPipelines[0].find((stage) => stage.$facet).$facet;
  assert.deepEqual(facetStage.data[0].$sort, {
    featured: -1,
    rating: -1,
    createdAt: -1,
    _id: 1,
  });
  assert.equal(facetStage.data[1].$skip, 3);
  assert.equal(facetStage.data[2].$limit, 3);
});

test("tour search, filters, and allowlisted sort are represented safely in the query", async () => {
  state.tourResult = facet([], 0);

  const response = await get(
    "/api/tours?q=Hunza.*&destination=hunza&category=mountains&price=100-50000&duration=2-6&rating=4.5&sort=price-asc"
  );
  assert.equal(response.status, 200);

  const pipeline = state.tourPipelines[0];
  const searchStage = pipeline.find((stage) => stage.$match?.$or?.some((item) => item.title));
  assert.equal(searchStage.$match.$or.find((item) => item.title).title.$regex, "Hunza\\.\\*");
  assert.ok(pipeline.some((stage) => stage.$match?.price?.$gte === 100));
  assert.ok(pipeline.some((stage) => stage.$match?.days?.$gte === 2));
  assert.ok(pipeline.some((stage) => stage.$match?.rating?.$gte === 4.5));

  const destinationStage = pipeline.find((stage) =>
    stage.$match?.$or?.some((item) => item["destination.slug"])
  );
  assert.ok(destinationStage);
  const categoryStage = pipeline.find((stage) =>
    stage.$match?.$or?.some((item) => item["categoryInfo.slug"])
  );
  assert.ok(categoryStage);

  const dataFacet = pipeline.find((stage) => stage.$facet).$facet.data;
  assert.deepEqual(dataFacet[0].$sort, { price: 1, createdAt: -1, _id: 1 });
});

test("tour details accept slugs and return related destination/category data", async () => {
  const tour = makeTour();
  state.tourResult = [tour];

  const response = await get("/api/tours/hunza-valley");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.slug, "hunza-valley");
  assert.equal(body.data.destination.slug, "hunza");
  assert.equal(body.data.categoryInfo.name, "Mountains");
  assert.deepEqual(body.data.gallery, ["/images/hunza.jpg", "/images/skardu.jpg"]);
  assert.equal(state.tourPipelines[0][0].$match.slug, "hunza-valley");
});

test("invalid tour identifiers return 400 and valid missing slugs return 404", async () => {
  const invalid = await get("/api/tours/invalid_slug");
  assert.equal(invalid.status, 400);
  assert.equal(state.tourPipelines.length, 0);

  state.tourResult = [];
  const missing = await get("/api/tours/no-such-tour");
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).message, "Tour not found.");
});

test("invalid query parameters and unsupported sorts are rejected before database access", async () => {
  const invalidPage = await get("/api/tours?page=0");
  assert.equal(invalidPage.status, 400);

  const invalidSort = await get("/api/tours?sort=createdAt");
  assert.equal(invalidSort.status, 400);

  const invalidLimit = await get("/api/tours?limit=51");
  assert.equal(invalidLimit.status, 400);
  assert.equal(state.tourPipelines.length, 0);
});

test("destination lists search, filter country, paginate, and include active tour counts", async () => {
  const destination = {
    _id: new mongoose.Types.ObjectId(),
    name: "Hunza",
    slug: "hunza",
    country: "Gilgit-Baltistan, Pakistan",
    description: "A high mountain valley.",
    image: "/images/hunza.jpg",
    gallery: ["/images/hunza.jpg"],
    attractions: ["Attabad Lake"],
    bestTime: "April to October",
    tourCount: 4,
  };
  state.destinationResult = facet([destination], 13);

  const response = await get("/api/destinations?q=Hunza&country=Pakistan&page=2&limit=5");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data[0].id, String(destination._id));
  assert.equal(body.data[0].tourCount, 4);
  assert.equal(body.data[0].image, "/images/hunza.jpg");
  assert.deepEqual(body.pagination, { page: 2, limit: 5, total: 13, totalPages: 3 });
  assert.match(state.destinationPipelines[0][0].$match.$or[0].name.$regex, /Hunza/);
  assert.match(state.destinationPipelines[0][0].$match.country.$regex, /Pakistan/);
});

test("destination details return related active tours and reject invalid identifiers", async () => {
  const destination = {
    _id: new mongoose.Types.ObjectId(),
    name: "Hunza",
    slug: "hunza",
    country: "Pakistan",
    description: "A high mountain valley.",
    image: "/images/hunza.jpg",
    gallery: [],
    attractions: [],
    bestTime: "",
  };
  const tour = makeTour();
  state.destinationDetail = destination;
  state.tourResult = facet([tour], 1);

  const response = await get("/api/destinations/hunza");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.data.slug, "hunza");
  assert.equal(body.data.tourCount, 1);
  assert.equal(body.data.tours[0].slug, "hunza-valley");
  assert.deepEqual(state.destinationFindOneFilter, { active: true, slug: "hunza" });

  const invalid = await get("/api/destinations/bad_slug");
  assert.equal(invalid.status, 400);
});

test("categories return only the public id, name, and slug fields", async () => {
  const category = {
    _id: new mongoose.Types.ObjectId(),
    name: "Mountains",
    slug: "mountains",
    description: "Private implementation detail",
  };
  state.categoryResult = [category];

  const response = await get("/api/categories");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.data, [{
    id: String(category._id),
    name: "Mountains",
    slug: "mountains",
  }]);
  assert.deepEqual(state.categoryPipelines[0][0], { $match: { active: true } });
});

test("reviews return approved public fields only and filter by tour slug", async () => {
  const review = {
    _id: new mongoose.Types.ObjectId(),
    tourId: new mongoose.Types.ObjectId(),
    userName: "Traveler",
    rating: 5,
    comment: "A wonderful trip from start to finish.",
    isSample: true,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    userId: new mongoose.Types.ObjectId(),
    bookingId: new mongoose.Types.ObjectId(),
    email: "private@example.test",
    tour: { _id: new mongoose.Types.ObjectId(), slug: "hunza-valley", title: "Hunza Valley" },
  };
  state.reviewResult = facet([review], 1);

  const response = await get("/api/reviews?tourId=hunza-valley&sort=rating&page=1&limit=2");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data[0].tourId, String(review.tourId));
  assert.equal(body.data[0].tour.slug, "hunza-valley");
  assert.equal(Object.hasOwn(body.data[0], "userId"), false);
  assert.equal(Object.hasOwn(body.data[0], "bookingId"), false);
  assert.equal(Object.hasOwn(body.data[0], "email"), false);
  assert.equal(state.reviewPipelines[0][0].$match.status, "approved");
  assert.ok(state.reviewPipelines[0].some((stage) => stage.$match?.["tour.slug"] === "hunza-valley"));
  const publicProjection = state.reviewPipelines[0].find((stage) => stage.$project);
  assert.equal(Object.hasOwn(publicProjection.$project, "userId"), false);
});

test("empty catalog results return an empty page with zero totals", async () => {
  state.tourResult = facet([], 0);
  const response = await get("/api/tours?q=not-found");
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.data, []);
  assert.deepEqual(body.pagination, { page: 1, limit: 6, total: 0, totalPages: 0 });
});

test("legacy /images paths remain served without changing stored image URLs", async () => {
  const response = await get("/images/hunza.jpg");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^image\/jpeg/);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
});

test("uploaded-image static mount allows frontend origins to display images", async () => {
  const response = await get("/uploads/tours/not-present.webp");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
});
