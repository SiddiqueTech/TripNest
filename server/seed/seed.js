import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { env } from "../config/env.js";
import {
  Booking,
  Category,
  ContactMessage,
  Destination,
  Notification,
  PasswordReset,
  Review,
  SiteSettings,
  Subscriber,
  Tour,
  User,
} from "../models/index.js";
import {
  getDemoBookingTemplates,
  makeDepartureDates,
  seedCategories,
  seedDestinations,
  seedReviews,
  seedSettings,
  seedTours,
} from "./seedData.js";

const BCRYPT_ROUNDS = 12;

function validateDoc(Model, data, label) {
  const doc = new Model(data);
  const err = doc.validateSync();
  if (err) {
    throw new Error(`Validation failed for ${label}: ${err.message}`);
  }
  return doc;
}

/**
 * Validates all 11 Mongoose schemas and seed payloads offline without touching MongoDB.
 */
function runDryCheck() {
  const dates = makeDepartureDates();
  const fakeUserId = new mongoose.Types.ObjectId();
  const fakeDestId = new mongoose.Types.ObjectId();
  const fakeCatId = new mongoose.Types.ObjectId();
  const fakeTourId = new mongoose.Types.ObjectId();
  const fakeBookingId = new mongoose.Types.ObjectId();

  for (const cat of seedCategories) {
    validateDoc(Category, cat, `Category(${cat.slug})`);
  }
  for (const dest of seedDestinations) {
    validateDoc(Destination, dest, `Destination(${dest.slug})`);
  }
  for (const tour of seedTours) {
    const { destinationSlug: _d, ...rest } = tour;
    validateDoc(
      Tour,
      { ...rest, destinationId: fakeDestId, categoryId: fakeCatId, availableDates: dates },
      `Tour(${tour.slug})`
    );
  }
  for (const rev of seedReviews) {
    const { tourSlug: _t, ...rest } = rev;
    validateDoc(Review, { ...rest, tourId: fakeTourId }, `Review(${rev.sampleKey})`);
  }
  validateDoc(SiteSettings, seedSettings, "SiteSettings(default)");

  validateDoc(
    User,
    {
      name: "Dry Run Traveler",
      email: "dryrun@tripnest.example",
      passwordHash: "$2a$12$placeholderhashvalueforvalidationonly1234567890",
      role: "user",
      accountStatus: "active",
      savedTours: [fakeTourId],
    },
    "User(sample)"
  );

  for (const b of getDemoBookingTemplates(dates)) {
    validateDoc(
      Booking,
      {
        bookingReference: b.bookingReference,
        userId: fakeUserId,
        tourId: fakeTourId,
        tourTitle: "Sample Tour",
        travelDate: b.travelDate,
        travelerCount: b.travelerCount,
        unitPrice: 45000,
        totalPrice: 45000 * b.travelerCount,
        status: b.status,
      },
      `Booking(${b.bookingReference})`
    );
  }

  validateDoc(
    Notification,
    {
      userId: fakeUserId,
      title: "Booking confirmed",
      message: "TN-DEMO02 (Skardu Adventure) is now Confirmed.",
      type: "booking",
      relatedId: fakeBookingId,
    },
    "Notification(sample)"
  );

  validateDoc(
    ContactMessage,
    {
      name: "Dry Run Visitor",
      email: "visitor@tripnest.example",
      subject: "Question about Hunza tour",
      message: "Hello, can you share details about departure dates?",
    },
    "ContactMessage(sample)"
  );

  validateDoc(
    Subscriber,
    { email: "subscriber@tripnest.example", status: "subscribed" },
    "Subscriber(sample)"
  );

  validateDoc(
    PasswordReset,
    {
      email: "dryrun@tripnest.example",
      codeHash: "placeholderhash",
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
    "PasswordReset(sample)"
  );

  console.log(
    `Dry-run passed: validated all 11 Mongoose models (${seedCategories.length} categories, ${seedDestinations.length} destinations, ${seedTours.length} tours, ${seedReviews.length} reviews, settings).`
  );
}

/**
 * Inserts a record only if one matching `filter` does not already exist.
 * Safe to run repeatedly; never overwrites or drops existing data.
 */
async function ensureRecord(Model, filter, docData, counts) {
  const existing = await Model.findOne(filter);
  if (existing) {
    counts.skipped += 1;
    return existing;
  }
  const created = await Model.create(docData);
  counts.created += 1;
  return created;
}

async function seedDatabase() {
  if (!env.mongodbUri) {
    console.error("Cannot seed MongoDB: MONGODB_URI is not set in server/.env.");
    console.error("Copy server/.env.example to server/.env and add your Atlas connection string.");
    process.exitCode = 1;
    return;
  }

  await connectDB();
  const dates = makeDepartureDates();
  const stats = {
    categories: { created: 0, skipped: 0 },
    destinations: { created: 0, skipped: 0 },
    tours: { created: 0, skipped: 0 },
    reviews: { created: 0, skipped: 0 },
    settings: { created: 0, skipped: 0 },
    users: { created: 0, skipped: 0 },
    bookings: { created: 0, skipped: 0 },
    notifications: { created: 0, skipped: 0 },
  };

  // 1. Categories
  const categoryMap = new Map();
  for (const cat of seedCategories) {
    const doc = await ensureRecord(Category, { slug: cat.slug }, cat, stats.categories);
    categoryMap.set(doc.name, doc);
  }

  // 2. Destinations
  const destinationMap = new Map();
  for (const dest of seedDestinations) {
    const doc = await ensureRecord(Destination, { slug: dest.slug }, dest, stats.destinations);
    destinationMap.set(doc.slug, doc);
  }

  // 3. Tours
  const tourMap = new Map();
  for (const rawTour of seedTours) {
    const { destinationSlug, ...rest } = rawTour;
    const dest = destinationMap.get(destinationSlug);
    const cat = categoryMap.get(rawTour.category);
    if (!dest || !cat) {
      throw new Error(`Missing destination (${destinationSlug}) or category (${rawTour.category}) for tour ${rawTour.slug}`);
    }
    const doc = await ensureRecord(
      Tour,
      { slug: rawTour.slug },
      { ...rest, destinationId: dest._id, categoryId: cat._id, availableDates: dates },
      stats.tours
    );
    tourMap.set(doc.slug, doc);
  }

  // 4. Sample Reviews
  for (const rawReview of seedReviews) {
    const { tourSlug, ...rest } = rawReview;
    const tour = tourMap.get(tourSlug);
    if (!tour) {
      throw new Error(`Missing tour (${tourSlug}) for review ${rawReview.sampleKey}`);
    }
    await ensureRecord(
      Review,
      { sampleKey: rawReview.sampleKey },
      { ...rest, tourId: tour._id },
      stats.reviews
    );
  }

  // 5. SiteSettings
  await ensureRecord(SiteSettings, { key: "default" }, seedSettings, stats.settings);

  // 6. Optional development accounts (only when configured in server/.env)
  if (env.seedAdminEmail && env.seedAdminPassword) {
    const email = env.seedAdminEmail.trim().toLowerCase();
    const existingAdmin = await User.findOne({ email });
    if (existingAdmin) {
      stats.users.skipped += 1;
    } else {
      const passwordHash = await bcrypt.hash(env.seedAdminPassword, BCRYPT_ROUNDS);
      await User.create({
        name: "TripNest Admin",
        email,
        passwordHash,
        role: "admin",
        accountStatus: "active",
      });
      stats.users.created += 1;
    }
  } else {
    console.log("Skipped admin seed account: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in server/.env to seed it.");
  }

  if (env.seedDemoEmail && env.seedDemoPassword) {
    const email = env.seedDemoEmail.trim().toLowerCase();
    let demoUser = await User.findOne({ email });
    if (demoUser) {
      stats.users.skipped += 1;
    } else {
      const passwordHash = await bcrypt.hash(env.seedDemoPassword, BCRYPT_ROUNDS);
      const baliTour = tourMap.get("bali-escape");
      demoUser = await User.create({
        name: "Demo Traveler",
        email,
        passwordHash,
        role: "user",
        accountStatus: "active",
        city: "Lahore",
        savedTours: baliTour ? [baliTour._id] : [],
      });
      stats.users.created += 1;
    }

    for (const tpl of getDemoBookingTemplates(dates)) {
      const tour = tourMap.get(tpl.tourSlug);
      if (!tour) continue;
      const booking = await ensureRecord(
        Booking,
        { bookingReference: tpl.bookingReference },
        {
          bookingReference: tpl.bookingReference,
          userId: demoUser._id,
          tourId: tour._id,
          tourTitle: tour.title,
          travelDate: tpl.travelDate,
          travelerCount: tpl.travelerCount,
          unitPrice: tour.price,
          totalPrice: tour.price * tpl.travelerCount,
          status: tpl.status,
          paymentStatus: "Pay later (pending)",
        },
        stats.bookings
      );

      if (tpl.bookingReference === "TN-DEMO02") {
        await ensureRecord(
          Notification,
          { userId: demoUser._id, type: "booking", relatedId: booking._id },
          {
            userId: demoUser._id,
            title: "Booking confirmed",
            message: `${booking.bookingReference} (${tour.title}) is now Confirmed.`,
            type: "booking",
            relatedId: booking._id,
          },
          stats.notifications
        );
      }
    }
  } else {
    console.log("Skipped demo traveler seed account: set SEED_DEMO_EMAIL and SEED_DEMO_PASSWORD in server/.env to seed it.");
  }

  console.log("Seed complete (idempotent summary):", JSON.stringify(stats));
}

const isDryRun = process.argv.includes("--dry-run");

try {
  if (isDryRun) {
    runDryCheck();
  } else {
    await seedDatabase();
  }
} catch (error) {
  console.error("Seed error:", error.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
