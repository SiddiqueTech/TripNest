import { z } from "zod";

const objectIdPattern = /^[a-f\d]{24}$/i;
const idOrSlugPattern = /^(?:[a-f\d]{24}|[a-z\d]+(?:-[a-z\d]+)*)$/i;
const pageSchema = z.coerce.number().int().min(1).max(10000).default(1);
const limitSchema = z.coerce.number().int().min(1).max(50);

function isRealIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80).optional(),
  phone: z.string().trim().max(20).regex(/^[+0-9\s-]{7,20}$/, "Enter a valid phone number.").or(z.literal("")).optional(),
  city: z.string().trim().max(60, "City name is too long.").optional(),
}).strict().refine((body) => Object.keys(body).length > 0, {
  message: "Provide at least one profile field to update.",
});

export const bookingsQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(10),
}).strict();

export const createBookingSchema = z.object({
  tourId: z.string().trim().min(1).max(160).regex(idOrSlugPattern, "Tour must be a valid ObjectId or slug."),
  travelDate: z.string().refine(isRealIsoDate, "Travel date must be a valid YYYY-MM-DD date."),
  travelerCount: z.number().int().min(1).max(10),
}).strict();

export const bookingParamsSchema = z.object({
  id: z.string().regex(objectIdPattern, "Booking ID must be a valid ObjectId."),
}).strict();

export const savedTourParamsSchema = z.object({
  tourId: z.string().trim().min(1).max(160).regex(idOrSlugPattern, "Tour must be a valid ObjectId or slug."),
}).strict();

export const notificationsQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(20),
}).strict();

export const savedToursQuerySchema = z.object({
  page: pageSchema,
  limit: limitSchema.default(12),
}).strict();

export const notificationParamsSchema = z.object({
  id: z.string().regex(objectIdPattern, "Notification ID must be a valid ObjectId."),
}).strict();
