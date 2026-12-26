import { Router } from "express";
import rateLimit from "express-rate-limit";
import { uploadImage } from "../controllers/upload.controller.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { parseImageUpload } from "../middleware/imageUpload.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

const uploadRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many image uploads. Please try again later." },
});

router.post(
  "/tours",
  uploadRateLimit,
  requireAuth,
  requireAdmin,
  parseImageUpload,
  asyncHandler(uploadImage("tours"))
);
router.post(
  "/destinations",
  uploadRateLimit,
  requireAuth,
  requireAdmin,
  parseImageUpload,
  asyncHandler(uploadImage("destinations"))
);

export default router;
