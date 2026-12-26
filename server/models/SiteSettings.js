import mongoose from "mongoose";
import { EMAIL_REGEX, URL_HTTP_REGEX, baseSchemaOptions } from "../utils/schemaOptions.js";

const optionalUrlField = {
  type: String,
  trim: true,
  default: "",
  validate: {
    validator: (v) => !v || URL_HTTP_REGEX.test(v),
    message: "Social links must start with http:// or https://",
  },
};

const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "default",
    },
    siteName: {
      type: String,
      required: [true, "Site name is required."],
      trim: true,
      default: "TripNest",
    },
    tagline: {
      type: String,
      trim: true,
      default: "",
    },
    contactEmail: {
      type: String,
      required: [true, "Enter a valid contact email."],
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "Enter a valid contact email."],
    },
    contactPhone: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    facebook: optionalUrlField,
    instagram: optionalUrlField,
    x: optionalUrlField,
  },
  baseSchemaOptions
);

export const SiteSettings = mongoose.model("SiteSettings", siteSettingsSchema);
