import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createContactMessage } from "../controllers/contact.controller.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { contactMessageSchema } from "../validators/contactNewsletter.js";

const router = Router();
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many contact submissions. Please try again later." },
});

router.post("/", contactLimiter, validate(contactMessageSchema), asyncHandler(createContactMessage));

export default router;
