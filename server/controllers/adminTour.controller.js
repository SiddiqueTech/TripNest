import mongoose from "mongoose";
import { Category } from "../models/Category.js";
import { Destination } from "../models/Destination.js";
import { Tour } from "../models/Tour.js";
import { HttpError } from "../utils/httpError.js";
import { parseIdOrSlug } from "../utils/publicCatalog.js";
import { isApprovedImagePath } from "../validators/adminTour.js";

function createSlug(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function resolveReferences(data) {
  let destinationQuery;
  if (mongoose.isValidObjectId(data.destinationId)) {
    destinationQuery = { _id: data.destinationId };
  } else {
    destinationQuery = { slug: data.destinationId.toLowerCase() };
  }

  const categorySlug = createSlug(data.category);
  const [destination, category] = await Promise.all([
    Destination.findOne(destinationQuery),
    Category.findOne({
      $or: [
        { slug: categorySlug },
        { name: { $regex: `^${data.category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      ],
    }),
  ]);
  if (!destination) {
    throw new HttpError(400, "Please choose a valid destination.");
  }
  if (!category) {
    throw new HttpError(400, "Please choose a valid tour category.");
  }
  return { destination, category };
}

function toResponse(tour) {
  const data = tour.toObject ? tour.toObject({ virtuals: false }) : tour;
  const { _id, __v, ...fields } = data;
  return {
    id: String(_id),
    ...fields,
    destinationId: String(data.destinationId),
    categoryId: String(data.categoryId),
  };
}

function normalizeTourPayload(data, destination, category) {
  if (![data.image, ...(data.gallery || [])].every(isApprovedImagePath)) {
    throw new HttpError(400, "Image paths must use an approved relative image path.");
  }

  const availableDates = [...new Set(data.availableDates)].sort();
  return {
    title: data.title,
    slug: createSlug(data.slug || data.title),
    destinationId: destination._id,
    categoryId: category._id,
    category: category.name,
    shortDescription: data.shortDescription,
    description: data.description,
    image: data.image,
    gallery: data.gallery.length ? data.gallery : [data.image],
    price: data.price,
    days: data.days,
    capacity: data.capacity,
    international: data.international,
    itinerary: data.itinerary,
    inclusions: data.inclusions,
    exclusions: data.exclusions,
    availableDates,
    featured: data.featured,
    active: data.active,
    isSample: false,
  };
}

export async function createAdminTour(req, res) {
  const { destination, category } = await resolveReferences(req.body);
  const payload = normalizeTourPayload(req.body, destination, category);
  if (!payload.slug) {
    throw new HttpError(400, "Tour slug is required.");
  }
  const tour = await Tour.create(payload);
  res.status(201).json({ ok: true, data: toResponse(tour) });
}

export async function updateAdminTour(req, res) {
  const identifier = parseIdOrSlug(req.params.idOrSlug, "tour");
  const tour = await Tour.findOne(identifier);
  if (!tour) {
    throw new HttpError(404, "Tour not found.");
  }

  const { destination, category } = await resolveReferences(req.body);
  const payload = normalizeTourPayload(req.body, destination, category);
  if (!payload.slug) {
    throw new HttpError(400, "Tour slug is required.");
  }

  Object.assign(tour, payload);
  await tour.save();
  res.status(200).json({ ok: true, data: toResponse(tour) });
}
