import mongoose from "mongoose";
import { EMAIL_REGEX, baseSchemaOptions } from "../utils/schemaOptions.js";

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please enter your name."],
      trim: true,
      minlength: [2, "Please enter your name."],
      maxlength: [100, "Name cannot exceed 100 characters."],
    },
    email: {
      type: String,
      required: [true, "Please enter a valid email address."],
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, "Please enter a valid email address."],
    },
    subject: {
      type: String,
      required: [true, "Please enter a subject."],
      trim: true,
      minlength: [3, "Please enter a subject."],
      maxlength: [200, "Subject cannot exceed 200 characters."],
    },
    message: {
      type: String,
      required: [true, "Message must be at least 10 characters."],
      trim: true,
      minlength: [10, "Message must be at least 10 characters."],
      maxlength: [2000, "Message is too long (max 2000 characters)."],
    },
    status: {
      type: String,
      enum: ["unread", "read"],
      default: "unread",
    },
  },
  baseSchemaOptions
);

contactMessageSchema.index({ status: 1, createdAt: -1 });

export const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
