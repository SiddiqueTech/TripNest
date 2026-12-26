import { apiRequest } from "./api.js";

async function getAllPages(path, limit, extraParams = {}) {
  const records = [];
  let page = 1;

  while (true) {
    const query = new URLSearchParams({
      ...extraParams,
      page: String(page),
      limit: String(limit),
    });
    const response = await apiRequest(`${path}?${query}`, { token: null });
    if (!Array.isArray(response.data) || !Number.isInteger(response.pagination?.totalPages)) {
      throw new Error("The TripNest API returned an invalid catalog response.");
    }

    records.push(...response.data);
    const totalPages = Math.max(1, response.pagination.totalPages);
    if (page >= totalPages) break;
    page += 1;
  }

  return records;
}

export async function getPublicCatalog() {
  const [tours, destinations, reviews, categoriesResponse] = await Promise.all([
    getAllPages("/tours", 50, { sort: "featured" }),
    getAllPages("/destinations", 50),
    getAllPages("/reviews", 50, { sort: "featured" }),
    apiRequest("/categories", { token: null }),
  ]);

  if (!Array.isArray(categoriesResponse.data)) {
    throw new Error("The TripNest API returned an invalid catalog response.");
  }

  return { tours, destinations, reviews, categories: categoriesResponse.data };
}
