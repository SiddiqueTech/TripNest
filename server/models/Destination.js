import mongoose from "mongoose";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const destinationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name must be at least 2 characters."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters."],
      maxlength: [100, "Name cannot exceed 100 characters."],
    },
    slug: {
      type: String,
      required: [true, "Slug is required."],
      unique: true,
      lowercase: true,
      trim: true,
    },
    country: {
      type: String,
      required: [true, "Country / region is required."],
      trim: true,
      maxlength: [120, "Country / region cannot exceed 120 characters."],
    },
    description: {
      type: String,
      required: [true, "Description must be at least 20 characters."],
      trim: true,
      minlength: [20, "Description must be at least 20 characters."],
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
    attractions: {
      type: [String],
      default: [],
    },
    bestTime: {
      type: String,
      trim: true,
      default: "",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  baseSchemaOptions
);

destinationSchema.index({ active: 1 });

export const Destination = mongoose.model("Destination", destinationSchema);
