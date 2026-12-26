import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  subscribeToNewsletter,
  unsubscribeFromNewsletter,
} from "../controllers/newsletter.controller.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { newsletterEmailSchema } from "../validators/contactNewsletter.js";

const router = Router();
const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many newsletter requests. Please try again later." },
});

router.post("/subscribe", newsletterLimiter, validate(newsletterEmailSchema), asyncHandler(subscribeToNewsletter));
router.post("/unsubscribe", newsletterLimiter, validate(newsletterEmailSchema), asyncHandler(unsubscribeFromNewsletter));

export default router;
