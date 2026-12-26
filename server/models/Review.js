import mongoose from "mongoose";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const reviewSchema = new mongoose.Schema(
  {
    tourId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tour",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      required: [true, "Choose a rating from 1 to 5."],
      min: [1, "Choose a rating from 1 to 5."],
      max: [5, "Choose a rating from 1 to 5."],
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number from 1 to 5.",
      },
    },
    comment: {
      type: String,
      required: [true, "Review must be 10 to 600 characters."],
      trim: true,
      minlength: [10, "Review must be 10 to 600 characters."],
      maxlength: [600, "Review must be 10 to 600 characters."],
    },
    status: {
      type: String,
      enum: ["approved", "hidden"],
      default: "approved",
    },
    isSample: {
      type: Boolean,
      default: false,
    },
    // Stable identifier for idempotent seeding of sample reviews
    sampleKey: {
      type: String,
      default: null,
    },
  },
  baseSchemaOptions
);

reviewSchema.index({ tourId: 1, status: 1 });
reviewSchema.index(
  { bookingId: 1 },
  { unique: true, partialFilterExpression: { bookingId: { $type: "objectId" } } }
);
reviewSchema.index(
  { sampleKey: 1 },
  { unique: true, partialFilterExpression: { sampleKey: { $type: "string" } } }
);

export const Review = mongoose.model("Review", reviewSchema);
