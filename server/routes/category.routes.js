import { Router } from "express";
import { listCategories } from "../controllers/category.controller.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { emptyQuerySchema } from "../validators/publicApi.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/", validateQuery(emptyQuerySchema), asyncHandler(listCategories));

export default router;
