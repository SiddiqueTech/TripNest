import { z } from "zod";
import { isValidIsoDate } from "../utils/schemaOptions.js";

export function isApprovedImagePath(value) {
  if (
    typeof value !== "string" ||
    (!value.startsWith("/images/") && !value.startsWith("/uploads/tours/")) ||
    value.includes("\\") ||
    value.includes("%") ||
    value.includes("?") ||
    value.includes("#") ||
    Array.from(value).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return false;
  }

  const segments = value.split("/");
  return segments.slice(1).every((segment) =>
    segment &&
    segment !== "." &&
    segment !== ".." &&
    !segment.includes(":") &&
    !/[. ]$/.test(segment)
  );
}

export const imagePathSchema = z.string()
  .trim()
  .min(1)
  .max(2048)
  .refine(isApprovedImagePath, "Image must use an approved relative image path.");

export const adminTourSchema = z.object({
  title: z.string().trim().min(3).max(140),
  slug: z.string().trim().max(160).optional(),
  destinationId: z.string().trim().min(1).max(160),
  category: z.string().trim().min(2).max(60),
  shortDescription: z.string().trim().min(1).max(300),
  description: z.string().trim().min(20),
  image: imagePathSchema,
  gallery: z.array(imagePathSchema).max(30).default([]),
  price: z.number().finite().min(1),
  days: z.number().int().min(1).max(60),
  capacity: z.number().int().min(1).max(500),
  international: z.boolean().default(false),
  itinerary: z.array(z.object({
    day: z.string().trim().min(1).max(40),
    title: z.string().trim().min(1).max(160),
    details: z.string().trim().max(2000).default(""),
  }).strict()).max(60).default([]),
  inclusions: z.array(z.string().trim().min(1).max(200)).max(100).default([]),
  exclusions: z.array(z.string().trim().min(1).max(200)).max(100).default([]),
  availableDates: z.array(z.string().refine(isValidIsoDate, "Date must use YYYY-MM-DD format.")).max(100).default([]),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
}).strict();
