import { z } from "zod";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isApprovedDestinationImagePath(value) {
  if (
    typeof value !== "string" ||
    (!value.startsWith("/images/") && !value.startsWith("/uploads/destinations/")) ||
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

  return value.split("/").slice(1).every((segment) =>
    segment &&
    segment !== "." &&
    segment !== ".." &&
    !segment.includes(":") &&
    !/[. ]$/.test(segment)
  );
}

const imagePath = z.string()
  .trim()
  .min(1)
  .max(2048)
  .refine(isApprovedDestinationImagePath, "Image must use an approved relative destination image path.");

export const adminDestinationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  sort: z.enum(["name", "newest", "oldest"]).default("name"),
}).strict();

export const adminDestinationParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "ID must be a valid ObjectId."),
}).strict();

const adminDestinationFields = {
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().regex(slugPattern, "Slug must contain lowercase letters, numbers and hyphens."),
  country: z.string().trim().min(1).max(120),
  description: z.string().trim().min(20).max(4000),
  image: imagePath,
  gallery: z.array(imagePath).max(30).default([]),
  attractions: z.array(z.string().trim().min(1).max(160)).max(100).default([]),
  bestTime: z.string().trim().max(160).default(""),
  active: z.boolean().default(true),
};

export const adminDestinationCreateSchema = z.object(adminDestinationFields).strict();

export const adminDestinationUpdateSchema = z.object(adminDestinationFields)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one destination field to update.",
  });
