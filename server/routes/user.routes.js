import { Router } from "express";
import {
  addSavedTour,
  createBooking,
  getBooking,
  getProfile,
  listBookings,
  listNotifications,
  listSavedTours,
  markAllNotificationsRead,
  markNotificationRead,
  removeSavedTour,
  updateProfile,
} from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate, validateParams } from "../middleware/validate.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  bookingParamsSchema,
  bookingsQuerySchema,
  createBookingSchema,
  notificationParamsSchema,
  notificationsQuerySchema,
  profileUpdateSchema,
  savedTourParamsSchema,
  savedToursQuerySchema,
} from "../validators/user.js";

const router = Router();

router.use(requireAuth);

router.get("/profile", asyncHandler(getProfile));
router.put("/profile", validate(profileUpdateSchema), asyncHandler(updateProfile));

router.get("/bookings", validateQuery(bookingsQuerySchema), asyncHandler(listBookings));
router.get("/bookings/:id", validateParams(bookingParamsSchema), asyncHandler(getBooking));
router.post("/bookings", validate(createBookingSchema), asyncHandler(createBooking));

router.get(
  "/saved-tours",
  validateQuery(savedToursQuerySchema),
  asyncHandler(listSavedTours)
);
router.post(
  "/saved-tours/:tourId",
  validateParams(savedTourParamsSchema),
  asyncHandler(addSavedTour)
);
router.delete(
  "/saved-tours/:tourId",
  validateParams(savedTourParamsSchema),
  asyncHandler(removeSavedTour)
);

router.get("/notifications", validateQuery(notificationsQuerySchema), asyncHandler(listNotifications));
router.patch(
  "/notifications/read-all",
  asyncHandler(markAllNotificationsRead)
);
router.patch(
  "/notifications/:id/read",
  validateParams(notificationParamsSchema),
  asyncHandler(markNotificationRead)
);

export default router;
