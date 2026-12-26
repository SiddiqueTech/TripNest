import { Router } from "express";
import { getDestination, listDestinations } from "../controllers/destination.controller.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { destinationsQuerySchema } from "../validators/publicApi.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/", validateQuery(destinationsQuerySchema), asyncHandler(listDestinations));
router.get("/:idOrSlug", asyncHandler(getDestination));

export default router;
