import { z } from "zod";

const emailSchema = z.string()
  .trim()
  .max(254)
  .email("Enter a valid email address.")
  .transform((email) => email.toLowerCase());

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  email: emailSchema,
  subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(200),
  message: z.string().trim().min(10, "Message must be at least 10 characters.").max(2000),
}).strict();

export const newsletterEmailSchema = z.object({
  email: emailSchema,
}).strict();
