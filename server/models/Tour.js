import mongoose from "mongoose";
import { baseSchemaOptions, isValidIsoDate } from "../utils/schemaOptions.js";

const itineraryItemSchema = new mongoose.Schema(
  {
    day: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const tourSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title must be at least 3 characters."],
      trim: true,
      minlength: [3, "Title must be at least 3 characters."],
      maxlength: [140, "Title cannot exceed 140 characters."],
    },
    slug: {
      type: String,
      required: [true, "Slug is required."],
      unique: true,
      lowercase: true,
      trim: true,
    },
    destinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Destination",
      required: [true, "Please choose a destination."],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required."],
    },
    // Preserved string field for direct frontend compatibility (e.g. tour.category)
    category: {
      type: String,
      required: [true, "Category is required."],
      trim: true,
    },
    shortDescription: {
      type: String,
      required: [true, "Short description is required."],
      trim: true,
      maxlength: [300, "Short description cannot exceed 300 characters."],
    },
    description: {
      type: String,
      required: [true, "Full description must be at least 20 characters."],
      trim: true,
      minlength: [20, "Full description must be at least 20 characters."],
    },
    image: {
      type: String,
      required: [true, "Main image is required."],
      trim: true,
    },
    gallery: {
      type: [String],
      default: [],
    },
    price: {
      type: Number,
      required: [true, "Price must be greater than 0."],
      min: [1, "Price must be greater than 0."],
    },
    days: {
      type: Number,
      required: [true, "Duration must be between 1 and 60 days."],
      min: [1, "Duration must be between 1 and 60 days."],
      max: [60, "Duration must be between 1 and 60 days."],
      validate: {
        validator: Number.isInteger,
        message: "Duration must be a whole number of days.",
      },
    },
    capacity: {
      type: Number,
      required: [true, "Capacity must be between 1 and 500 seats."],
      min: [1, "Capacity must be between 1 and 500 seats."],
      max: [500, "Capacity must be between 1 and 500 seats."],
      validate: {
        validator: Number.isInteger,
        message: "Capacity must be a whole number.",
      },
    },
    international: {
      type: Boolean,
      default: false,
    },
    itinerary: {
      type: [itineraryItemSchema],
      default: [],
    },
    inclusions: {
      type: [String],
      default: [],
    },
    exclusions: {
      type: [String],
      default: [],
    },
    availableDates: {
      type: [String],
      default: [],
      validate: {
        validator: (dates) => dates.every((d) => isValidIsoDate(d)),
        message: "Dates must use the format YYYY-MM-DD.",
      },
    },
    featured: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
  },
  baseSchemaOptions
);

tourSchema.index({ active: 1, featured: 1 });
tourSchema.index({ destinationId: 1, categoryId: 1 });

export const Tour = mongoose.model("Tour", tourSchema);
