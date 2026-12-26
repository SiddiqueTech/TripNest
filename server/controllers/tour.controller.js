import { Tour } from "../models/Tour.js";
import { HttpError } from "../utils/httpError.js";
import {
  pagination,
  parseIdOrSlug,
  publicTourProject,
  publicTourStages,
  toPublicTour,
  tourSort,
} from "../utils/publicCatalog.js";

export async function listTours(req, res) {
  const { page, limit, sort, ...filters } = req.validatedQuery;
  const skip = (page - 1) * limit;
  const [result = { data: [], metadata: [] }] = await Tour.aggregate([
    ...publicTourStages(filters),
    {
      $facet: {
        data: [
          { $sort: tourSort(sort) },
          { $skip: skip },
          { $limit: limit },
          publicTourProject,
        ],
        metadata: [{ $count: "total" }],
      },
    },
  ]);
  const total = result.metadata[0]?.total || 0;
  res.status(200).json({
    ok: true,
    data: result.data.map(toPublicTour),
    pagination: pagination(page, limit, total),
  });
}

export async function getTour(req, res) {
  const identifier = parseIdOrSlug(req.params.idOrSlug, "tour");
  const [tour] = await Tour.aggregate([
    ...publicTourStages({}, identifier),
    { $limit: 1 },
    publicTourProject,
  ]);
  if (!tour) {
    throw new HttpError(404, "Tour not found.");
  }
  res.status(200).json({ ok: true, data: toPublicTour(tour) });
}
