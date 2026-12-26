import { z } from "zod";
import { isValidIsoDate } from "../utils/schemaOptions.js";

const pageSchema = z.coerce.number().int().min(1).max(10000).default(1);
const limitSchema = z.coerce.number().int().min(1).max(50);
const rangePattern = /^\d*(?:\.\d+)?-\d*(?:\.\d+)?$/;
const integerRangePattern = /^\d*-\d*$/;
const idOrSlugPattern = /^(?:[a-f\d]{24}|[a-z\d]+(?:-[a-z\d]+)*)$/i;

const optionalPrice = z.coerce.number().finite().min(0).max(100000000).optional();
const optionalDays = z.coerce.number().int().min(1).max(60).optional();

function rangeBounds(value) {
  if (!value) return null;
  const [minimum, maximum] = value.split("-");
  return {
    min: minimum === "" ? undefined : Number(minimum),
    max: maximum === "" ? undefined : Number(maximum),
  };
}

function addRangeIssue(ctx, path, value) {
  if (value.min !== undefined && value.max !== undefined && value.min > value.max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path,
      message: "The minimum must not exceed the maximum.",
    });
  }
}

export const toursQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(6),
  q: z.string().trim().max(120).optional(),
  destination: z.string().trim().min(1).max(120).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  price: z.string().regex(rangePattern, "Use a price range such as 50000-200000.")
    .refine((value) => value !== "-", "Provide a minimum or maximum price.").optional(),
  duration: z.string().regex(integerRangePattern, "Use a duration range such as 3-7.")
    .refine((value) => value !== "-", "Provide a minimum or maximum duration.").optional(),
  minPrice: optionalPrice,
  maxPrice: optionalPrice,
  minDays: optionalDays,
  maxDays: optionalDays,
  rating: z.coerce.number().finite().min(1).max(5).optional(),
  minRating: z.coerce.number().finite().min(1).max(5).optional(),
  date: z.string().refine(isValidIsoDate, "Date must use YYYY-MM-DD format.").optional(),
  travelers: z.coerce.number().int().min(1).max(10).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "rating", "newest"]).default("featured"),
}).strict().superRefine((query, ctx) => {
  if (query.price && (query.minPrice !== undefined || query.maxPrice !== undefined)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["price"],
      message: "Use either price or minPrice/maxPrice, not both.",
    });
  }
  if (query.duration && (query.minDays !== undefined || query.maxDays !== undefined)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["duration"],
      message: "Use either duration or minDays/maxDays, not both.",
    });
  }
  if (query.rating !== undefined && query.minRating !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["rating"],
      message: "Use either rating or minRating, not both.",
    });
  }
  const priceBounds = query.price ? rangeBounds(query.price) : { min: query.minPrice, max: query.maxPrice };
  const dayBounds = query.duration ? rangeBounds(query.duration) : { min: query.minDays, max: query.maxDays };
  addRangeIssue(ctx, ["price"], priceBounds);
  addRangeIssue(ctx, ["duration"], dayBounds);
  if (dayBounds.min !== undefined && dayBounds.min < 1) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["duration"], message: "Duration must be at least one day." });
  }
  if (dayBounds.max !== undefined && dayBounds.max > 60) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["duration"], message: "Duration cannot exceed 60 days." });
  }
});

export const destinationsQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(12),
  q: z.string().trim().max(120).optional(),
  country: z.string().trim().min(1).max(120).optional(),
}).strict();

export const reviewsQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(10),
  tourId: z.string().trim().max(160)
    .refine((value) => idOrSlugPattern.test(value), "Tour must be a valid ObjectId or slug.")
    .optional(),
  sort: z.enum(["featured", "newest", "oldest", "rating", "rating-asc"]).default("newest"),
}).strict();

export const emptyQuerySchema = z.object({}).strict();

export function isValidIdOrSlug(value) {
  return typeof value === "string" && idOrSlugPattern.test(value);
}
