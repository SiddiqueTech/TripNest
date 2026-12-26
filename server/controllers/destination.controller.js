import { Category } from "../models/Category.js";
import { Destination } from "../models/Destination.js";
import { Tour } from "../models/Tour.js";
import { HttpError } from "../utils/httpError.js";
import {
  escapeRegex,
  pagination,
  parseIdOrSlug,
  publicTourProject,
  publicTourStages,
  toPublicDestination,
  toPublicTour,
  tourSort,
} from "../utils/publicCatalog.js";

const publicDestinationProject = {
  $project: {
    _id: 1,
    name: 1,
    slug: 1,
    country: 1,
    description: 1,
    image: 1,
    gallery: 1,
    attractions: 1,
    bestTime: 1,
    createdAt: 1,
    updatedAt: 1,
    tourCount: 1,
  },
};

export async function listDestinations(req, res) {
  const { page, limit, q, country } = req.validatedQuery;
  const skip = (page - 1) * limit;
  const match = { active: true };
  if (q) {
    const search = { $regex: escapeRegex(q), $options: "i" };
    match.$or = [{ name: search }, { country: search }];
  }
  if (country) {
    match.country = { $regex: `(?:^|,\\s*)${escapeRegex(country)}$`, $options: "i" };
  }

  const [result = { data: [], metadata: [] }] = await Destination.aggregate([
    { $match: match },
    {
      $lookup: {
        from: Tour.collection.name,
        let: { destinationId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$destinationId", "$$destinationId"] },
                  { $eq: ["$active", true] },
                ],
              },
            },
          },
          {
            $lookup: {
              from: Category.collection.name,
              localField: "categoryId",
              foreignField: "_id",
              as: "category",
            },
          },
          { $unwind: "$category" },
          { $match: { "category.active": true } },
          { $count: "total" },
        ],
        as: "tourStats",
      },
    },
    { $addFields: { tourCount: { $ifNull: [{ $arrayElemAt: ["$tourStats.total", 0] }, 0] } } },
    {
      $facet: {
        data: [
          { $sort: { name: 1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          publicDestinationProject,
        ],
        metadata: [{ $count: "total" }],
      },
    },
  ]);
  const total = result.metadata[0]?.total || 0;
  res.status(200).json({
    ok: true,
    data: result.data.map(toPublicDestination),
    pagination: pagination(page, limit, total),
  });
}

export async function getDestination(req, res) {
  const identifier = parseIdOrSlug(req.params.idOrSlug, "destination");
  const destination = await Destination.findOne({ active: true, ...identifier }).lean();
  if (!destination) {
    throw new HttpError(404, "Destination not found.");
  }

  const [result = { data: [], metadata: [] }] = await Tour.aggregate([
    ...publicTourStages({}, { destinationId: destination._id }),
    {
      $facet: {
        data: [
          { $sort: tourSort("featured") },
          { $limit: 50 },
          publicTourProject,
        ],
        metadata: [{ $count: "total" }],
      },
    },
  ]);
  const tourCount = result.metadata[0]?.total || 0;
  res.status(200).json({
    ok: true,
    data: {
      ...toPublicDestination(destination),
      tourCount,
      tours: result.data.map(toPublicTour),
    },
  });
}
