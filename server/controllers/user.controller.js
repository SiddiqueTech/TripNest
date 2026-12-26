import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Notification } from "../models/Notification.js";
import { Tour } from "../models/Tour.js";
import { User } from "../models/User.js";
import { HttpError } from "../utils/httpError.js";
import {
  pagination,
  parseIdOrSlug,
  publicTourProject,
  publicTourStages,
  toPublicTour,
} from "../utils/publicCatalog.js";

const ACTIVE_BOOKING_STATUSES = ["Pending", "Confirmed", "Completed"];

function profileRecord(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    city: user.city || "",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function bookingRecord(booking) {
  const record = typeof booking.toObject === "function" ? booking.toObject() : booking;
  const { _id, ...fields } = record;
  delete fields.__v;
  return { id: String(_id || record.id), ...fields, userId: String(fields.userId) };
}

function notificationRecord(notification) {
  const record = typeof notification.toObject === "function" ? notification.toObject() : notification;
  return {
    id: String(record._id || record.id),
    title: record.title,
    message: record.message,
    type: record.type,
    relatedId: record.relatedId ? String(record.relatedId) : null,
    readAt: record.readAt,
    createdAt: record.createdAt,
  };
}

function requireTraveler(req) {
  if (req.user.role !== "user") {
    throw new HttpError(403, "Traveler access required.");
  }
}

function isFutureOrToday(value) {
  return value >= new Date().toISOString().slice(0, 10);
}

function transactionUnavailable(error) {
  return error?.code === 20 ||
    error?.code === 303 ||
    (error?.codeName === "IllegalOperation" && /transaction|replica set|mongos/i.test(error.message || ""));
}

async function findBookableTour(identifier, session) {
  let query = Tour.findOne({ ...identifier, active: true })
    .select("_id title price capacity availableDates");
  if (session) query = query.session(session);
  return query;
}

function assertBookableTour(tour, travelDate) {
  if (!tour) throw new HttpError(404, "Tour is not available.");
  if (!isFutureOrToday(travelDate) || !tour.availableDates.includes(travelDate)) {
    throw new HttpError(400, "Choose an available travel date for this tour.");
  }
}

async function bookedSeats(tourId, travelDate, session) {
  let query = Booking.aggregate([
    {
      $match: {
        tourId,
        travelDate,
        status: { $in: ACTIVE_BOOKING_STATUSES },
      },
    },
    { $group: { _id: null, booked: { $sum: "$travelerCount" } } },
  ]);
  if (session) query = query.session(session);
  const [usage = { booked: 0 }] = await query;
  return usage.booked;
}

function newBookingData(req, tour) {
  return {
    bookingReference: `TN-${randomBytes(6).toString("hex").toUpperCase()}`,
    userId: new mongoose.Types.ObjectId(req.auth.userId),
    tourId: tour._id,
    tourTitle: tour.title,
    travelDate: req.body.travelDate,
    travelerCount: req.body.travelerCount,
    unitPrice: tour.price,
    totalPrice: tour.price * req.body.travelerCount,
    status: "Pending",
    paymentStatus: "Pay later (pending)",
  };
}

async function createBookingWithoutTransactions(req, identifier) {
  const tour = await findBookableTour(identifier);
  assertBookableTour(tour, req.body.travelDate);
  const booking = await Booking.create(newBookingData(req, tour));
  try {
    const booked = await bookedSeats(tour._id, req.body.travelDate);
    if (booked > tour.capacity) {
      const cleanup = await Booking.deleteOne({ _id: booking._id });
      if (cleanup.deletedCount !== 1) {
        console.warn("Could not remove a provisional booking after a capacity conflict.");
        throw new HttpError(500, "Booking could not be completed safely. Please contact support.");
      }
      throw new HttpError(409, "Not enough seats remain for that travel date.");
    }
  } catch (error) {
    if (error instanceof HttpError && error.statusCode === 409) throw error;
    if (error instanceof HttpError && error.statusCode === 500) throw error;
    try {
      await Booking.deleteOne({ _id: booking._id });
    } catch {
      console.warn("Could not remove a provisional booking after a capacity check failure.");
    }
    throw error;
  }
  return booking;
}

async function createBookingWithTransaction(req, identifier) {
  let session;
  let booking;
  let unavailable = false;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const tour = await findBookableTour(identifier, session);
      assertBookableTour(tour, req.body.travelDate);

      // A shared Tour write makes concurrent booking transactions conflict and retry.
      const lock = await Tour.updateOne({ _id: tour._id }, { $inc: { __v: 1 } }, { session });
      if (lock.matchedCount !== 1) throw new HttpError(409, "Tour availability changed. Please try again.");

      const booked = await bookedSeats(tour._id, req.body.travelDate, session);
      if (booked + req.body.travelerCount > tour.capacity) {
        throw new HttpError(409, "Not enough seats remain for that travel date.");
      }
      [booking] = await Booking.create([newBookingData(req, tour)], { session });
    });
  } catch (error) {
    if (!transactionUnavailable(error)) throw error;
    unavailable = true;
  } finally {
    if (session) await session.endSession();
  }
  if (unavailable) return createBookingWithoutTransactions(req, identifier);
  return booking;
}

export function getProfile(req, res) {
  res.status(200).json({ ok: true, data: profileRecord(req.user) });
}

export async function updateProfile(req, res) {
  const user = await User.findByIdAndUpdate(
    req.auth.userId,
    { $set: req.body },
    { new: true, runValidators: true }
  ).select("name email phone city createdAt updatedAt");
  if (!user) {
    throw new HttpError(404, "User profile not found.");
  }
  res.status(200).json({ ok: true, data: profileRecord(user) });
}

export async function listBookings(req, res) {
  const { page, limit } = req.validatedQuery;
  const filter = { userId: req.auth.userId };
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  res.status(200).json({
    ok: true,
    data: bookings.map(bookingRecord),
    pagination: pagination(page, limit, total),
  });
}

export async function getBooking(req, res) {
  const booking = await Booking.findOne({
    _id: req.validatedParams.id,
    userId: req.auth.userId,
  }).lean();
  if (!booking) {
    throw new HttpError(404, "Booking not found.");
  }
  res.status(200).json({ ok: true, data: bookingRecord(booking) });
}

export async function createBooking(req, res) {
  requireTraveler(req);
  const identifier = parseIdOrSlug(req.body.tourId, "tour");
  const booking = await createBookingWithTransaction(req, identifier);
  res.status(201).json({ ok: true, data: bookingRecord(booking) });
}

export async function listSavedTours(req, res) {
  const { page, limit } = req.validatedQuery;
  const savedIds = req.user.savedTours || [];
  const pageIds = savedIds.slice((page - 1) * limit, page * limit);
  if (pageIds.length === 0) {
    return res.status(200).json({
      ok: true,
      data: [],
      pagination: pagination(page, limit, savedIds.length),
    });
  }

  const tours = await Tour.aggregate([
    ...publicTourStages({}, { _id: { $in: pageIds } }),
    publicTourProject,
  ]);
  const byId = new Map(tours.map((tour) => [String(tour._id), toPublicTour(tour)]));
  const data = pageIds.map((id) => byId.get(String(id))).filter(Boolean);
  return res.status(200).json({
    ok: true,
    data,
    pagination: pagination(page, limit, savedIds.length),
  });
}

export async function addSavedTour(req, res) {
  requireTraveler(req);
  const identifier = parseIdOrSlug(req.validatedParams.tourId, "tour");
  const [tour] = await Tour.aggregate([
    ...publicTourStages({}, identifier),
    { $limit: 1 },
    publicTourProject,
  ]);
  if (!tour) {
    throw new HttpError(404, "Tour is not available.");
  }

  await User.updateOne(
    { _id: req.auth.userId },
    { $addToSet: { savedTours: tour._id } }
  );
  res.status(200).json({ ok: true, data: toPublicTour(tour) });
}

export async function removeSavedTour(req, res) {
  requireTraveler(req);
  const identifier = parseIdOrSlug(req.validatedParams.tourId, "tour");
  const tour = await Tour.findOne(identifier).select("_id");
  if (!tour) {
    throw new HttpError(404, "Tour not found.");
  }

  await User.updateOne(
    { _id: req.auth.userId },
    { $pull: { savedTours: tour._id } }
  );
  res.status(200).json({ ok: true, data: { tourId: String(tour._id), saved: false } });
}

export async function listNotifications(req, res) {
  const { page, limit } = req.validatedQuery;
  const filter = { userId: req.auth.userId };
  const [notifications, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
  ]);
  res.status(200).json({
    ok: true,
    data: notifications.map(notificationRecord),
    pagination: pagination(page, limit, total),
  });
}

export async function markNotificationRead(req, res) {
  const filter = { _id: req.validatedParams.id, userId: req.auth.userId };
  const notification = await Notification.findOneAndUpdate(
    { ...filter, readAt: null },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (notification) {
    return res.status(200).json({ ok: true, data: notificationRecord(notification) });
  }

  const existing = await Notification.findOne(filter).lean();
  if (!existing) {
    throw new HttpError(404, "Notification not found.");
  }
  return res.status(200).json({ ok: true, data: notificationRecord(existing) });
}

export async function markAllNotificationsRead(req, res) {
  const result = await Notification.updateMany(
    { userId: req.auth.userId, readAt: null },
    { $set: { readAt: new Date() } }
  );
  res.status(200).json({
    ok: true,
    data: { updatedCount: result.modifiedCount || 0 },
  });
}
