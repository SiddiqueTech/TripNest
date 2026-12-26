import { Router } from "express";
import { listTours, getTour } from "../controllers/tour.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { toursQuerySchema } from "../validators/publicApi.js";

const router = Router();

router.get("/", validateQuery(toursQuerySchema), asyncHandler(listTours));
router.get("/:idOrSlug", asyncHandler(getTour));

export default router;
