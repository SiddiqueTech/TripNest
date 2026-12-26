import mongoose from "mongoose";
import { baseSchemaOptions } from "../utils/schemaOptions.js";

const authSessionSchema = new mongoose.Schema(
  {
    tokenId: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  baseSchemaOptions
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ userId: 1, expiresAt: 1 });

export const AuthSession = mongoose.model("AuthSession", authSessionSchema);
