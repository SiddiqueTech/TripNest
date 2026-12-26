import { Router } from "express";
import {
  createAdminCategory,
  deleteAdminCategory,
  deleteAdminMessage,
  deleteAdminReview,
  deleteAdminTour,
  getAdminBooking,
  getAdminMessage,
  getAdminTour,
  getAdminUser,
  getDashboardStats,
  listAdminBookings,
  listAdminCategories,
  listAdminMessages,
  listAdminReviews,
  listAdminTours,
  listAdminUsers,
  updateAdminBookingStatus,
  updateAdminCategory,
  updateAdminMessageStatus,
  updateAdminReviewStatus,
  updateAdminUserStatus,
} from "../controllers/admin.controller.js";
import {
  createAdminDestination,
  deleteAdminDestination,
  getAdminDestination,
  listAdminDestinations,
  updateAdminDestination,
} from "../controllers/adminDestination.controller.js";
import {
  deleteAdminSubscriber,
  getAdminSubscriber,
  listAdminSubscribers,
  updateAdminSubscriberStatus,
} from "../controllers/adminSubscriber.controller.js";
import { createAdminTour, updateAdminTour } from "../controllers/adminTour.controller.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validate, validateParams } from "../middleware/validate.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { adminTourSchema } from "../validators/adminTour.js";
import {
  adminDestinationCreateSchema,
  adminDestinationParamsSchema,
  adminDestinationsQuerySchema,
  adminDestinationUpdateSchema,
} from "../validators/adminDestination.js";
import {
  adminBookingStatusSchema,
  adminBookingsQuerySchema,
  adminCategoriesQuerySchema,
  adminCategoryCreateSchema,
  adminCategoryUpdateSchema,
  adminIdParamsSchema,
  adminMessageStatusSchema,
  adminMessagesQuerySchema,
  adminReviewStatusSchema,
  adminReviewsQuerySchema,
  adminSubscriberStatusSchema,
  adminSubscribersQuerySchema,
  adminTourParamsSchema,
  adminToursQuerySchema,
  adminUserStatusSchema,
  adminUsersQuerySchema,
} from "../validators/admin.js";

const router = Router();

router.use(requireAuth, requireAdmin);

router.get("/dashboard/stats", asyncHandler(getDashboardStats));

router.get(
  "/destinations",
  validateQuery(adminDestinationsQuerySchema),
  asyncHandler(listAdminDestinations)
);
router.get(
  "/destinations/:id",
  validateParams(adminDestinationParamsSchema),
  asyncHandler(getAdminDestination)
);
router.post(
  "/destinations",
  validate(adminDestinationCreateSchema),
  asyncHandler(createAdminDestination)
);
router.put(
  "/destinations/:id",
  validateParams(adminDestinationParamsSchema),
  validate(adminDestinationUpdateSchema),
  asyncHandler(updateAdminDestination)
);
router.delete(
  "/destinations/:id",
  validateParams(adminDestinationParamsSchema),
  asyncHandler(deleteAdminDestination)
);

router.get("/tours", validateQuery(adminToursQuerySchema), asyncHandler(listAdminTours));
router.get("/tours/:idOrSlug", validateParams(adminTourParamsSchema), asyncHandler(getAdminTour));
router.post("/tours", validate(adminTourSchema), asyncHandler(createAdminTour));
router.put("/tours/:idOrSlug", validate(adminTourSchema), asyncHandler(updateAdminTour));
router.delete("/tours/:idOrSlug", validateParams(adminTourParamsSchema), asyncHandler(deleteAdminTour));

router.get("/bookings", validateQuery(adminBookingsQuerySchema), asyncHandler(listAdminBookings));
router.get("/bookings/:id", validateParams(adminIdParamsSchema), asyncHandler(getAdminBooking));
router.patch(
  "/bookings/:id/status",
  validateParams(adminIdParamsSchema),
  validate(adminBookingStatusSchema),
  asyncHandler(updateAdminBookingStatus)
);

router.get("/users", validateQuery(adminUsersQuerySchema), asyncHandler(listAdminUsers));
router.get("/users/:id", validateParams(adminIdParamsSchema), asyncHandler(getAdminUser));
router.patch(
  "/users/:id/status",
  validateParams(adminIdParamsSchema),
  validate(adminUserStatusSchema),
  asyncHandler(updateAdminUserStatus)
);

router.get("/categories", validateQuery(adminCategoriesQuerySchema), asyncHandler(listAdminCategories));
router.post("/categories", validate(adminCategoryCreateSchema), asyncHandler(createAdminCategory));
router.put(
  "/categories/:id",
  validateParams(adminIdParamsSchema),
  validate(adminCategoryUpdateSchema),
  asyncHandler(updateAdminCategory)
);
router.delete("/categories/:id", validateParams(adminIdParamsSchema), asyncHandler(deleteAdminCategory));

router.get("/reviews", validateQuery(adminReviewsQuerySchema), asyncHandler(listAdminReviews));
router.patch(
  "/reviews/:id/status",
  validateParams(adminIdParamsSchema),
  validate(adminReviewStatusSchema),
  asyncHandler(updateAdminReviewStatus)
);
router.delete("/reviews/:id", validateParams(adminIdParamsSchema), asyncHandler(deleteAdminReview));

router.get("/messages", validateQuery(adminMessagesQuerySchema), asyncHandler(listAdminMessages));
router.get("/messages/:id", validateParams(adminIdParamsSchema), asyncHandler(getAdminMessage));
router.patch(
  "/messages/:id/status",
  validateParams(adminIdParamsSchema),
  validate(adminMessageStatusSchema),
  asyncHandler(updateAdminMessageStatus)
);
router.delete("/messages/:id", validateParams(adminIdParamsSchema), asyncHandler(deleteAdminMessage));

router.get("/subscribers", validateQuery(adminSubscribersQuerySchema), asyncHandler(listAdminSubscribers));
router.get("/subscribers/:id", validateParams(adminIdParamsSchema), asyncHandler(getAdminSubscriber));
router.patch(
  "/subscribers/:id/status",
  validateParams(adminIdParamsSchema),
  validate(adminSubscriberStatusSchema),
  asyncHandler(updateAdminSubscriberStatus)
);
router.delete("/subscribers/:id", validateParams(adminIdParamsSchema), asyncHandler(deleteAdminSubscriber));

export default router;
