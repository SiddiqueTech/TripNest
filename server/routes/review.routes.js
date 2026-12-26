import { Router } from "express";
import { listReviews } from "../controllers/review.controller.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { reviewsQuerySchema } from "../validators/publicApi.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/", validateQuery(reviewsQuerySchema), asyncHandler(listReviews));

export default router;
