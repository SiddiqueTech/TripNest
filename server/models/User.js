import mongoose from "mongoose";
import { EMAIL_REGEX, PHONE_REGEX, baseSchemaOptions } from "../utils/schemaOptions.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please enter your full name."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters."],
      maxlength: [80, "Name cannot exceed 80 characters."],
    },
    email: {
      type: String,
      required: [true, "Please enter a valid email address."],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "Please enter a valid email address."],
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required."],
      select: false,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    accountStatus: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator: (v) => !v || PHONE_REGEX.test(v),
        message: "Enter a valid phone number.",
      },
    },
    city: {
      type: String,
      trim: true,
      maxlength: [60, "City name is too long."],
      default: "",
    },
    savedTours: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Tour" }],
      default: [],
    },
  },
  baseSchemaOptions
);

userSchema.index({ role: 1, accountStatus: 1 });

export const User = mongoose.model("User", userSchema);
