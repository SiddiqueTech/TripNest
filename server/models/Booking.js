import mongoose from "mongoose";
import { baseSchemaOptions, isValidIsoDate } from "../utils/schemaOptions.js";

export const BOOKING_STATUSES = ["Pending", "Confirmed", "Cancelled", "Completed"];

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tourId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tour",
      required: true,
    },
    tourTitle: {
      type: String,
      required: true,
      trim: true,
    },
    travelDate: {
      type: String,
      required: true,
      validate: {
        validator: isValidIsoDate,
        message: "Travel date must use YYYY-MM-DD format.",
      },
    },
    travelerCount: {
      type: Number,
      required: true,
      min: [1, "Enter at least 1 traveler."],
      max: [10, "You can book up to 10 travelers at a time."],
      validate: {
        validator: Number.isInteger,
        message: "Traveler count must be a whole number.",
      },
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "Pending",
    },
    paymentStatus: {
      type: String,
      trim: true,
      default: "Pay later (pending)",
    },
  },
  baseSchemaOptions
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ tourId: 1, travelDate: 1, status: 1 });

export const Booking = mongoose.model("Booking", bookingSchema);
