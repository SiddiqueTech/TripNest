import { Review } from "../models/Review.js";
import { Tour } from "../models/Tour.js";
import { pagination, parseIdOrSlug } from "../utils/publicCatalog.js";

const reviewSort = (sort) => {
  const sorts = {
    featured: { isSample: 1, rating: -1, createdAt: -1, _id: 1 },
    newest: { createdAt: -1, _id: 1 },
    oldest: { createdAt: 1, _id: 1 },
    rating: { rating: -1, createdAt: -1, _id: 1 },
    "rating-asc": { rating: 1, createdAt: -1, _id: 1 },
  };
  return sorts[sort] || sorts.newest;
};

export async function listReviews(req, res) {
  const { page, limit, sort, tourId } = req.validatedQuery;
  const skip = (page - 1) * limit;
  const pipeline = [{ $match: { status: "approved" } }];

  let tourSlug;
  if (tourId) {
    const identifier = parseIdOrSlug(tourId, "tour");
    if (identifier._id) {
      pipeline[0].$match.tourId = identifier._id;
    } else {
      tourSlug = identifier.slug;
    }
  }

  pipeline.push(
    {
      $lookup: {
        from: Tour.collection.name,
        let: { tourId: "$tourId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$tourId"] } } },
          { $match: { active: true } },
          {
            $lookup: {
              from: "destinations",
              localField: "destinationId",
              foreignField: "_id",
              as: "publicDestination",
            },
          },
          { $unwind: "$publicDestination" },
          { $match: { "publicDestination.active": true } },
          {
            $lookup: {
              from: "categories",
              localField: "categoryId",
              foreignField: "_id",
              as: "publicCategory",
            },
          },
          { $unwind: "$publicCategory" },
          { $match: { "publicCategory.active": true } },
          { $project: { _id: 1, slug: 1, title: 1 } },
        ],
        as: "tour",
      },
    },
    { $unwind: "$tour" }
  );

  if (tourSlug) {
    pipeline.push({ $match: { "tour.slug": tourSlug } });
  }

  pipeline.push(
    {
      $project: {
        _id: 1,
        tourId: 1,
        userName: 1,
        rating: 1,
        comment: 1,
        isSample: 1,
        createdAt: 1,
        tour: { _id: "$tour._id", slug: "$tour.slug", title: "$tour.title" },
      },
    },
    {
      $facet: {
        data: [
          { $sort: reviewSort(sort) },
          { $skip: skip },
          { $limit: limit },
        ],
        metadata: [{ $count: "total" }],
      },
    }
  );

  const [result = { data: [], metadata: [] }] = await Review.aggregate(pipeline);
  const total = result.metadata[0]?.total || 0;
  res.status(200).json({
    ok: true,
    data: result.data.map((review) => ({
      id: String(review._id),
      tourId: String(review.tourId),
      userName: review.userName,
      rating: review.rating,
      comment: review.comment,
      isSample: Boolean(review.isSample),
      createdAt: review.createdAt,
      tour: {
        id: String(review.tour._id),
        slug: review.tour.slug,
        title: review.tour.title,
      },
    })),
    pagination: pagination(page, limit, total),
  });
}
