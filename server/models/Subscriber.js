import mongoose from "mongoose";
import { EMAIL_REGEX, baseSchemaOptions } from "../utils/schemaOptions.js";

const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Please enter a valid email address."],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "Please enter a valid email address."],
    },
    status: {
      type: String,
      enum: ["subscribed", "unsubscribed"],
      default: "subscribed",
    },
  },
  baseSchemaOptions
);

export const Subscriber = mongoose.model("Subscriber", subscriberSchema);
