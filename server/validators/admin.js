import { z } from "zod";

const objectIdPattern = /^[a-f\d]{24}$/i;
const idOrSlugPattern = /^(?:[a-f\d]{24}|[a-z\d]+(?:-[a-z\d]+)*)$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const page = z.coerce.number().int().min(1).max(10000).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(20);
const search = z.string().trim().max(120).optional();

export const adminToursQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["active", "inactive", "all"]).default("all"),
  category: z.string().trim().regex(idOrSlugPattern).optional(),
  destination: z.string().trim().regex(idOrSlugPattern).optional(),
  sort: z.enum(["newest", "oldest", "title", "price-asc", "price-desc"]).default("newest"),
}).strict();

export const adminBookingsQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["Pending", "Confirmed", "Cancelled", "Completed"]).optional(),
  sort: z.enum(["newest", "oldest", "travel-date", "total-asc", "total-desc"]).default("newest"),
}).strict();

export const adminUsersQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["active", "suspended"]).optional(),
  role: z.enum(["user", "admin"]).optional(),
  sort: z.enum(["newest", "oldest", "name", "email"]).default("newest"),
}).strict();

export const adminReviewsQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["approved", "hidden"]).optional(),
  sort: z.enum(["newest", "oldest", "rating-asc", "rating-desc"]).default("newest"),
}).strict();

export const adminMessagesQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["unread", "read"]).optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
}).strict();

export const adminSubscribersQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["subscribed", "unsubscribed"]).optional(),
  sort: z.enum(["newest", "oldest", "email"]).default("newest"),
}).strict();

export const adminCategoriesQuerySchema = z.object({
  page,
  limit,
  q: search,
  status: z.enum(["active", "inactive", "all"]).default("all"),
  sort: z.enum(["name", "newest", "oldest"]).default("name"),
}).strict();

export const adminIdParamsSchema = z.object({
  id: z.string().regex(objectIdPattern, "ID must be a valid ObjectId."),
}).strict();

export const adminTourParamsSchema = z.object({
  idOrSlug: z.string().trim().regex(idOrSlugPattern, "Tour identifier is invalid."),
}).strict();

export const adminCategoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().regex(slugPattern, "Slug must contain lowercase letters, numbers and hyphens."),
  description: z.string().trim().max(300).default(""),
  active: z.boolean().default(true),
}).strict();

export const adminCategoryUpdateSchema = adminCategoryCreateSchema.partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one category field to update.",
  });

export const adminBookingStatusSchema = z.object({
  status: z.enum(["Pending", "Confirmed", "Cancelled", "Completed"]),
}).strict();

export const adminUserStatusSchema = z.object({
  status: z.enum(["active", "suspended"]),
}).strict();

export const adminReviewStatusSchema = z.object({
  status: z.enum(["approved", "hidden"]),
}).strict();

export const adminMessageStatusSchema = z.object({
  status: z.enum(["unread", "read"]),
}).strict();

export const adminSubscriberStatusSchema = z.object({
  status: z.enum(["subscribed", "unsubscribed"]),
}).strict();
