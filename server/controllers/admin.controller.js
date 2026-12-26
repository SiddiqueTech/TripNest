import { AuthSession } from "../models/AuthSession.js";
import { Booking, BOOKING_STATUSES } from "../models/Booking.js";
import { Category } from "../models/Category.js";
import { ContactMessage } from "../models/ContactMessage.js";
import { Destination } from "../models/Destination.js";
import { Review } from "../models/Review.js";
import { Tour } from "../models/Tour.js";
import { User } from "../models/User.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex, pagination, parseIdOrSlug } from "../utils/publicCatalog.js";

const REVENUE_STATUSES = ["Confirmed", "Completed"];
const BOOKING_TRANSITIONS = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Completed", "Cancelled"],
  Cancelled: [],
  Completed: [],
};
const SORTS = {
  tours: {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    title: { title: 1, _id: 1 },
    "price-asc": { price: 1, _id: 1 },
    "price-desc": { price: -1, _id: -1 },
  },
  bookings: {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    "travel-date": { travelDate: 1, _id: 1 },
    "total-asc": { totalPrice: 1, _id: 1 },
    "total-desc": { totalPrice: -1, _id: -1 },
  },
  users: {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    name: { name: 1, _id: 1 },
    email: { email: 1, _id: 1 },
  },
  reviews: {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    "rating-asc": { rating: 1, _id: 1 },
    "rating-desc": { rating: -1, _id: -1 },
  },
  messages: {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
  },
  categories: {
    name: { name: 1, _id: 1 },
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
  },
};

function idOf(value) {
  if (value && typeof value === "object" && value._id) return String(value._id);
  return value == null ? null : String(value);
}

function pageResult(data, page, limit, total) {
  return { ok: true, data, pagination: pagination(page, limit, total) };
}

function searchRegex(value) {
  return new RegExp(escapeRegex(value), "i");
}

function tourRecord(tour) {
  const destination = tour.destinationId && typeof tour.destinationId === "object"
    ? tour.destinationId
    : null;
  const category = tour.categoryId && typeof tour.categoryId === "object"
    ? tour.categoryId
    : null;
  const { _id, __v, destinationId, categoryId, ...fields } = tour;
  return {
    id: String(_id),
    ...fields,
    destinationId: idOf(destination || destinationId),
    categoryId: idOf(category || categoryId),
    destination: destination ? {
      id: String(destination._id),
      name: destination.name,
      country: destination.country,
      slug: destination.slug,
    } : null,
    categoryInfo: category ? {
      id: String(category._id),
      name: category.name,
      slug: category.slug,
    } : null,
    location: destination ? [destination.name, destination.country].filter(Boolean).join(", ") : "",
  };
}

function bookingRecord(booking) {
  const { _id, __v, userId, ...fields } = booking;
  const user = userId && typeof userId === "object" ? userId : null;
  return {
    id: String(_id),
    ...fields,
    userId: idOf(user || userId),
    user: user ? {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      city: user.city || "",
    } : null,
  };
}

function userRecord(user) {
  const { _id, __v, passwordHash, ...fields } = user;
  return { id: String(_id), ...fields };
}

function reviewRecord(review) {
  const { _id, __v, tourId, userId, bookingId, ...fields } = review;
  return {
    id: String(_id),
    ...fields,
    tourId: idOf(tourId),
    userId: idOf(userId),
    bookingId: idOf(bookingId),
    tourTitle: tourId && typeof tourId === "object" ? tourId.title : "",
  };
}

function messageRecord(message, includeMessage = false) {
  const { _id, __v, message: body, ...fields } = message;
  return {
    id: String(_id),
    ...fields,
    ...(includeMessage ? { message: body } : {}),
  };
}

function categoryRecord(category) {
  const { _id, __v, ...fields } = category;
  return { id: String(_id), ...fields };
}

function getIdFilter(value, label) {
  return parseIdOrSlug(value, label);
}

export async function getDashboardStats(_req, res) {
  const [
    totalUsers,
    totalTours,
    totalBookings,
    bookingStatusRows,
    pendingBookings,
    confirmedBookings,
    recentBookings,
    recentUsers,
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),
    Tour.countDocuments({}),
    Booking.countDocuments({}),
    Booking.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$totalPrice" } } },
    ]),
    Booking.countDocuments({ status: "Pending" }),
    Booking.countDocuments({ status: "Confirmed" }),
    Booking.find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .populate("userId", "name email phone city")
      .lean(),
    User.find({ role: "user" })
      .select("name email accountStatus createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .lean(),
  ]);
  res.status(200).json({
    ok: true,
    data: {
      totalUsers,
      totalTours,
      totalBookings,
      totalRevenue: bookingStatusRows
        .filter((row) => REVENUE_STATUSES.includes(row._id))
        .reduce((sum, row) => sum + row.total, 0),
      pendingBookings,
      confirmedBookings,
      bookingStatusCounts: Object.fromEntries(bookingStatusRows.map((row) => [row._id, row.count])),
      recentBookings: recentBookings.map(bookingRecord),
      recentUsers: recentUsers.map(userRecord),
    },
  });
}

export async function listAdminTours(req, res) {
  const { page, limit, q, status, category, destination, sort } = req.validatedQuery;
  const filter = {};
  if (status !== "all") filter.active = status === "active";
  if (q) {
    const regex = searchRegex(q);
    filter.$or = [{ title: regex }, { slug: regex }, { category: regex }];
  }
  if (category) {
    const found = await Category.findOne(getIdFilter(category, "category")).select("_id");
    if (!found) return res.status(200).json(pageResult([], page, limit, 0));
    filter.categoryId = found._id;
  }
  if (destination) {
    const found = await Destination.findOne(getIdFilter(destination, "destination")).select("_id");
    if (!found) return res.status(200).json(pageResult([], page, limit, 0));
    filter.destinationId = found._id;
  }

  const [tours, total] = await Promise.all([
    Tour.find(filter)
      .populate("destinationId", "name country slug")
      .populate("categoryId", "name slug")
      .sort(SORTS.tours[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Tour.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(tours.map(tourRecord), page, limit, total));
}

export async function getAdminTour(req, res) {
  const tour = await Tour.findOne(getIdFilter(req.validatedParams.idOrSlug, "tour"))
    .populate("destinationId", "name country slug")
    .populate("categoryId", "name slug")
    .lean();
  if (!tour) throw new HttpError(404, "Tour not found.");
  res.status(200).json({ ok: true, data: tourRecord(tour) });
}

export async function deleteAdminTour(req, res) {
  const identifier = getIdFilter(req.validatedParams.idOrSlug, "tour");
  const tour = await Tour.findOne(identifier).select("_id");
  if (!tour) throw new HttpError(404, "Tour not found.");
  const [bookings, reviews, savedByUsers] = await Promise.all([
    Booking.countDocuments({ tourId: tour._id }),
    Review.countDocuments({ tourId: tour._id }),
    User.countDocuments({ savedTours: tour._id }),
  ]);
  if (bookings || reviews || savedByUsers) {
    throw new HttpError(409, "Tour cannot be deleted while bookings, reviews, or saved-tour references exist.");
  }
  await Tour.deleteOne({ _id: tour._id });
  res.status(200).json({ ok: true, data: { id: String(tour._id) } });
}

export async function listAdminBookings(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    const regex = searchRegex(q);
    const matchingUsers = await User.find({ $or: [{ name: regex }, { email: regex }] })
      .select("_id")
      .lean();
    filter.$or = [
      { bookingReference: regex },
      { tourTitle: regex },
      { userId: { $in: matchingUsers.map((user) => user._id) } },
    ];
  }
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate("userId", "name email phone city")
      .sort(SORTS.bookings[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(bookings.map(bookingRecord), page, limit, total));
}

export async function getAdminBooking(req, res) {
  const booking = await Booking.findById(req.validatedParams.id)
    .populate("userId", "name email phone city")
    .lean();
  if (!booking) throw new HttpError(404, "Booking not found.");
  res.status(200).json({ ok: true, data: bookingRecord(booking) });
}

export async function updateAdminBookingStatus(req, res) {
  const booking = await Booking.findById(req.validatedParams.id).select("status");
  if (!booking) throw new HttpError(404, "Booking not found.");
  const nextStatus = req.body.status;
  if (!BOOKING_STATUSES.includes(nextStatus) || !BOOKING_TRANSITIONS[booking.status]?.includes(nextStatus)) {
    throw new HttpError(409, "This booking status transition is not allowed.");
  }
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: booking.status },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  ).populate("userId", "name email phone city").lean();
  if (!updated) throw new HttpError(409, "Booking status changed; reload and try again.");
  res.status(200).json({ ok: true, data: bookingRecord(updated) });
}

export async function listAdminUsers(req, res) {
  const { page, limit, q, status, role, sort } = req.validatedQuery;
  const filter = {};
  if (status) filter.accountStatus = status;
  if (role) filter.role = role;
  if (q) {
    const regex = searchRegex(q);
    filter.$or = [{ name: regex }, { email: regex }];
  }
  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email role accountStatus phone city createdAt updatedAt")
      .sort(SORTS.users[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(users.map(userRecord), page, limit, total));
}

export async function getAdminUser(req, res) {
  const user = await User.findById(req.validatedParams.id)
    .select("name email role accountStatus phone city createdAt updatedAt")
    .lean();
  if (!user) throw new HttpError(404, "User not found.");
  const [totalBookings, pendingBookings, completedBookings] = await Promise.all([
    Booking.countDocuments({ userId: user._id }),
    Booking.countDocuments({ userId: user._id, status: "Pending" }),
    Booking.countDocuments({ userId: user._id, status: "Completed" }),
  ]);
  res.status(200).json({
    ok: true,
    data: { ...userRecord(user), bookingStats: { totalBookings, pendingBookings, completedBookings } },
  });
}

export async function updateAdminUserStatus(req, res) {
  const user = await User.findById(req.validatedParams.id).select("role accountStatus");
  if (!user) throw new HttpError(404, "User not found.");
  const nextStatus = req.body.status;
  if (user.accountStatus === nextStatus) {
    const unchanged = await User.findById(user._id)
      .select("name email role accountStatus phone city createdAt updatedAt")
      .lean();
    return res.status(200).json({ ok: true, data: userRecord(unchanged) });
  }
  if (nextStatus === "suspended" && String(user._id) === req.auth.userId) {
    throw new HttpError(409, "You cannot suspend your own administrator account.");
  }
  if (nextStatus === "suspended" && user.role === "admin") {
    throw new HttpError(409, "Administrator accounts cannot be suspended through this endpoint.");
  }
  const updated = await User.findOneAndUpdate(
    { _id: user._id, accountStatus: user.accountStatus },
    { $set: { accountStatus: nextStatus } },
    { new: true, runValidators: true }
  ).select("name email role accountStatus phone city createdAt updatedAt").lean();
  if (!updated) throw new HttpError(409, "Account status changed; reload and try again.");
  if (nextStatus === "suspended") {
    await AuthSession.deleteMany({ userId: user._id });
  }
  res.status(200).json({ ok: true, data: userRecord(updated) });
}

export async function listAdminCategories(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status !== "all") filter.active = status === "active";
  if (q) {
    const regex = searchRegex(q);
    filter.$or = [{ name: regex }, { slug: regex }];
  }
  const [categories, total] = await Promise.all([
    Category.find(filter)
      .sort(SORTS.categories[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Category.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(categories.map(categoryRecord), page, limit, total));
}

export async function createAdminCategory(req, res) {
  const category = await Category.create(req.body);
  res.status(201).json({ ok: true, data: categoryRecord(category.toObject()) });
}

export async function updateAdminCategory(req, res) {
  const category = await Category.findById(req.validatedParams.id);
  if (!category) throw new HttpError(404, "Category not found.");
  Object.assign(category, req.body);
  await category.save();
  res.status(200).json({ ok: true, data: categoryRecord(category.toObject()) });
}

export async function deleteAdminCategory(req, res) {
  const category = await Category.findById(req.validatedParams.id).select("_id");
  if (!category) throw new HttpError(404, "Category not found.");
  if (await Tour.exists({ categoryId: category._id })) {
    throw new HttpError(409, "Category cannot be deleted while tours reference it.");
  }
  await Category.deleteOne({ _id: category._id });
  res.status(200).json({ ok: true, data: { id: String(category._id) } });
}

export async function listAdminReviews(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    const regex = searchRegex(q);
    filter.$or = [{ userName: regex }, { comment: regex }];
  }
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate("tourId", "title")
      .sort(SORTS.reviews[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(reviews.map(reviewRecord), page, limit, total));
}

export async function updateAdminReviewStatus(req, res) {
  const review = await Review.findById(req.validatedParams.id).select("status");
  if (!review) throw new HttpError(404, "Review not found.");
  if (!["approved", "hidden"].includes(req.body.status) || review.status === req.body.status) {
    throw new HttpError(409, "Review status is unchanged or invalid.");
  }
  const updated = await Review.findOneAndUpdate(
    { _id: review._id, status: review.status },
    { $set: { status: req.body.status } },
    { new: true, runValidators: true }
  ).populate("tourId", "title").lean();
  if (!updated) throw new HttpError(409, "Review status changed; reload and try again.");
  res.status(200).json({ ok: true, data: reviewRecord(updated) });
}

export async function deleteAdminReview(req, res) {
  const review = await Review.findByIdAndDelete(req.validatedParams.id).select("_id");
  if (!review) throw new HttpError(404, "Review not found.");
  res.status(200).json({ ok: true, data: { id: String(review._id) } });
}

export async function listAdminMessages(req, res) {
  const { page, limit, q, status, sort } = req.validatedQuery;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    const regex = searchRegex(q);
    filter.$or = [{ name: regex }, { email: regex }, { subject: regex }, { message: regex }];
  }
  const [messages, total] = await Promise.all([
    ContactMessage.find(filter)
      .select("name email subject status createdAt updatedAt")
      .sort(SORTS.messages[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ContactMessage.countDocuments(filter),
  ]);
  res.status(200).json(pageResult(messages.map((message) => messageRecord(message)), page, limit, total));
}

export async function getAdminMessage(req, res) {
  const message = await ContactMessage.findById(req.validatedParams.id).lean();
  if (!message) throw new HttpError(404, "Message not found.");
  res.status(200).json({ ok: true, data: messageRecord(message, true) });
}

export async function updateAdminMessageStatus(req, res) {
  const message = await ContactMessage.findById(req.validatedParams.id).select("status");
  if (!message) throw new HttpError(404, "Message not found.");
  const updated = await ContactMessage.findOneAndUpdate(
    { _id: message._id, status: message.status },
    { $set: { status: req.body.status } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new HttpError(409, "Message status changed; reload and try again.");
  res.status(200).json({ ok: true, data: messageRecord(updated, true) });
}

export async function deleteAdminMessage(req, res) {
  const message = await ContactMessage.findByIdAndDelete(req.validatedParams.id).select("_id");
  if (!message) throw new HttpError(404, "Message not found.");
  res.status(200).json({ ok: true, data: { id: String(message._id) } });
}
