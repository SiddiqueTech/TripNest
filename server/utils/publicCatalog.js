import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Category } from "../models/Category.js";
import { Destination } from "../models/Destination.js";
import { Review } from "../models/Review.js";
import { HttpError } from "./httpError.js";

const ACTIVE_BOOKING_STATUSES = ["Pending", "Confirmed", "Completed"];

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseIdOrSlug(value, label) {
  if (/^[a-f\d]{24}$/i.test(value)) {
    return { _id: new mongoose.Types.ObjectId(value) };
  }
  if (/^[a-z\d]+(?:-[a-z\d]+)*$/i.test(value)) {
    return { slug: value.toLowerCase() };
  }
  throw new HttpError(400, `Invalid ${label} identifier.`);
}

function numericRange(query, rangeKey, minimumKey, maximumKey) {
  if (query[rangeKey]) {
    const [minimum, maximum] = query[rangeKey].split("-");
    return {
      ...(minimum ? { $gte: Number(minimum) } : {}),
      ...(maximum ? { $lte: Number(maximum) } : {}),
    };
  }
  return {
    ...(query[minimumKey] !== undefined ? { $gte: query[minimumKey] } : {}),
    ...(query[maximumKey] !== undefined ? { $lte: query[maximumKey] } : {}),
  };
}

function addRangeMatch(match, field, range) {
  if (Object.keys(range).length) match[field] = range;
}

function exactOrIdFilter(value, field, idField, nameField) {
  const escaped = escapeRegex(value);
  const matchers = [
    { [field]: { $regex: `^${escaped}$`, $options: "i" } },
    { [nameField]: { $regex: `^${escaped}$`, $options: "i" } },
  ];
  if (/^[a-f\d]{24}$/i.test(value)) {
    matchers.push({ [idField]: new mongoose.Types.ObjectId(value) });
  }
  return { $or: matchers };
}

export const publicTourProject = {
  $project: {
    _id: 1,
    title: 1,
    slug: 1,
    destinationId: 1,
    categoryId: 1,
    category: 1,
    shortDescription: 1,
    description: 1,
    image: 1,
    gallery: 1,
    price: 1,
    days: 1,
    capacity: 1,
    international: 1,
    itinerary: 1,
    inclusions: 1,
    exclusions: 1,
    availableDates: 1,
    availability: 1,
    featured: 1,
    createdAt: 1,
    updatedAt: 1,
    rating: 1,
    reviewCount: 1,
    location: {
      $concat: [
        { $ifNull: ["$destination.name", ""] },
        ", ",
        { $ifNull: ["$destination.country", ""] },
      ],
    },
    destination: {
      _id: "$destination._id",
      slug: "$destination.slug",
      name: "$destination.name",
      country: "$destination.country",
      description: "$destination.description",
      image: "$destination.image",
      gallery: "$destination.gallery",
      attractions: "$destination.attractions",
      bestTime: "$destination.bestTime",
    },
    categoryInfo: {
      _id: "$categoryInfo._id",
      slug: "$categoryInfo.slug",
      name: "$categoryInfo.name",
      description: "$categoryInfo.description",
    },
  },
};

export function publicTourStages(query = {}, initialMatch = {}) {
  const stages = [
    { $match: { active: true, ...initialMatch } },
    {
      $lookup: {
        from: Destination.collection.name,
        localField: "destinationId",
        foreignField: "_id",
        as: "destination",
      },
    },
    { $unwind: "$destination" },
    { $match: { "destination.active": true } },
    {
      $lookup: {
        from: Category.collection.name,
        localField: "categoryId",
        foreignField: "_id",
        as: "categoryInfo",
      },
    },
    { $unwind: "$categoryInfo" },
    { $match: { "categoryInfo.active": true } },
    {
      $lookup: {
        from: Review.collection.name,
        let: { tourId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$tourId", "$$tourId"] },
                  { $eq: ["$status", "approved"] },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              average: { $avg: "$rating" },
              reviewCount: { $sum: 1 },
            },
          },
        ],
        as: "reviewStats",
      },
    },
    {
      $addFields: {
        rating: {
          $cond: [
            { $gt: [{ $ifNull: [{ $arrayElemAt: ["$reviewStats.reviewCount", 0] }, 0] }, 0] },
            { $round: [{ $arrayElemAt: ["$reviewStats.average", 0] }, 1] },
            null,
          ],
        },
        reviewCount: { $ifNull: [{ $arrayElemAt: ["$reviewStats.reviewCount", 0] }, 0] },
      },
    },
    {
      $lookup: {
        from: Booking.collection.name,
        let: { tourId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$tourId", "$$tourId"] },
                  { $in: ["$status", ACTIVE_BOOKING_STATUSES] },
                ],
              },
            },
          },
          { $group: { _id: "$travelDate", bookedSeats: { $sum: "$travelerCount" } } },
        ],
        as: "bookingCounts",
      },
    },
    {
      $addFields: {
        availability: {
          $map: {
            input: { $ifNull: ["$availableDates", []] },
            as: "departureDate",
            in: {
              $let: {
                vars: {
                  booking: {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: "$bookingCounts",
                          as: "count",
                          cond: { $eq: ["$$count._id", "$$departureDate"] },
                        },
                      },
                      0,
                    ],
                  },
                },
                in: {
                  date: "$$departureDate",
                  seatsLeft: {
                    $max: [
                      0,
                      { $subtract: ["$capacity", { $ifNull: ["$$booking.bookedSeats", 0] }] },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    },
  ];

  if (query.q) {
    const search = { $regex: escapeRegex(query.q), $options: "i" };
    stages.push({
      $match: {
        $or: [
          { title: search },
          { "destination.name": search },
          { shortDescription: search },
          { category: search },
          { "categoryInfo.name": search },
        ],
      },
    });
  }

  if (query.destination) {
    stages.push({
      $match: exactOrIdFilter(
        query.destination,
        "destination.slug",
        "destination._id",
        "destination.name"
      ),
    });
  }

  if (query.category) {
    const escapedLegacyCategory = escapeRegex(query.category);
    const categoryMatchers = [
      { "categoryInfo.slug": query.category.toLowerCase() },
      { "categoryInfo.name": { $regex: `^${escapedLegacyCategory}$`, $options: "i" } },
      { category: { $regex: `^${escapedLegacyCategory}$`, $options: "i" } },
    ];
    if (/^[a-f\d]{24}$/i.test(query.category)) {
      categoryMatchers.push({ categoryId: new mongoose.Types.ObjectId(query.category) });
    }
    stages.push({
      $match: { $or: categoryMatchers },
    });
  }

  const priceRange = numericRange(query, "price", "minPrice", "maxPrice");
  const durationRange = numericRange(query, "duration", "minDays", "maxDays");
  const ranges = {};
  addRangeMatch(ranges, "price", priceRange);
  addRangeMatch(ranges, "days", durationRange);
  if (Object.keys(ranges).length) stages.push({ $match: ranges });

  const minimumRating = query.minRating ?? query.rating;
  if (minimumRating !== undefined) {
    stages.push({ $match: { rating: { $gte: minimumRating } } });
  }

  if (query.date || query.travelers) {
    const minimumDate = query.date || new Date().toISOString().slice(0, 10);
    const minimumTravelers = query.travelers || 1;
    stages.push({
      $addFields: {
        matchingAvailability: {
          $filter: {
            input: "$availability",
            as: "departure",
            cond: {
              $and: [
                { $gte: ["$$departure.date", minimumDate] },
                { $gte: ["$$departure.seatsLeft", minimumTravelers] },
              ],
            },
          },
        },
      },
    });
    stages.push({ $match: { $expr: { $gt: [{ $size: "$matchingAvailability" }, 0] } } });
  }

  return stages;
}

export function tourSort(sort) {
  const sorts = {
    featured: { featured: -1, rating: -1, createdAt: -1, _id: 1 },
    "price-asc": { price: 1, createdAt: -1, _id: 1 },
    "price-desc": { price: -1, createdAt: -1, _id: 1 },
    rating: { rating: -1, reviewCount: -1, createdAt: -1, _id: 1 },
    newest: { createdAt: -1, _id: 1 },
  };
  return sorts[sort] || sorts.featured;
}

function nestedPublicRecord(record) {
  if (!record) return null;
  const { _id, __v, ...fields } = record;
  return { id: String(_id), ...fields };
}

export function toPublicTour(tour) {
  const { _id, __v, ...fields } = tour;
  return {
    id: String(_id),
    ...fields,
    destinationId: String(tour.destinationId),
    categoryId: String(tour.categoryId),
    destination: nestedPublicRecord(tour.destination),
    categoryInfo: nestedPublicRecord(tour.categoryInfo),
  };
}

export function toPublicDestination(destination) {
  const { _id, __v, ...fields } = destination;
  return { id: String(_id), ...fields };
}

export function toPublicCategory(category) {
  return {
    id: String(category._id),
    name: category.name,
    slug: category.slug,
  };
}

export function pagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}
