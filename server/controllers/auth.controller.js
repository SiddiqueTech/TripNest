import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { AuthSession, PasswordReset, User } from "../models/index.js";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

const emailSchema = z.string().trim().email().transform((email) => email.toLowerCase());
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .regex(/[A-Za-z]/, "Password must contain at least one letter.")
  .regex(/\d/, "Password must contain at least one number.");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((body) => body.password === body.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required."),
});

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});

export const passwordResetConfirmSchema = z.object({
  email: emailSchema,
  code: z.string().min(1, "Reset code is required.").max(128),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
}).refine((body) => body.newPassword === body.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    phone: user.phone,
    city: user.city,
    savedTours: user.savedTours,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function createSession(user) {
  const tokenId = randomUUID();
  const token = jwt.sign({ sub: String(user._id) }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: env.jwtExpiresIn,
    jwtid: tokenId,
  });
  const payload = jwt.decode(token);
  if (!payload || typeof payload === "string" || !payload.exp) {
    throw new Error("Could not determine authentication token expiry.");
  }

  await AuthSession.create({
    tokenId,
    userId: user._id,
    expiresAt: new Date(payload.exp * 1000),
  });
  return token;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const existing = await User.findOne({ email });
  if (existing) {
    throw new HttpError(409, "An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: "user",
  });
  const token = await createSession(user);
  res.status(201).json({ ok: true, token, user: publicUser(user) });
});

export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select("+passwordHash");
  if (
    !user ||
    user.accountStatus !== "active" ||
    !(await bcrypt.compare(req.body.password, user.passwordHash))
  ) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const token = await createSession(user);
  res.status(200).json({ ok: true, token, user: publicUser(user) });
});

export const getMe = (req, res) => {
  res.status(200).json({ ok: true, user: req.user });
};

export const logout = asyncHandler(async (req, res) => {
  await AuthSession.deleteOne({ tokenId: req.auth.tokenId, userId: req.auth.userId });
  res.status(200).json({ ok: true, message: "Logged out." });
});

export const requestPasswordReset = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email, accountStatus: "active" }).select("_id");

  if (user) {
    const now = new Date();
    const code = randomBytes(32).toString("hex");
    const codeHash = createHash("sha256").update(code).digest("hex");

    await PasswordReset.updateMany(
      { email, usedAt: null },
      { $set: { usedAt: now } }
    );
    await PasswordReset.create({
      email,
      codeHash,
      expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
    });
  }

  res.status(202).json({
    ok: true,
    message: "If an account exists for this email, a reset request has been recorded.",
  });
});

export const confirmPasswordReset = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;
  const now = new Date();
  const reset = await PasswordReset.findOne({
    email,
    usedAt: null,
    expiresAt: { $gt: now },
  })
    .select("+codeHash")
    .sort({ createdAt: -1 });

  const suppliedHash = createHash("sha256").update(code).digest();
  const storedHash = /^[a-f\d]{64}$/i.test(reset?.codeHash || "")
    ? Buffer.from(reset.codeHash, "hex")
    : Buffer.alloc(32);
  const validCode = reset && timingSafeEqual(suppliedHash, storedHash);
  if (!validCode) {
    throw new HttpError(400, "Invalid or expired reset code.");
  }

  const claimed = await PasswordReset.findOneAndUpdate(
    { _id: reset._id, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { new: true }
  );
  if (!claimed) {
    throw new HttpError(400, "Invalid or expired reset code.");
  }

  const user = await User.findOne({ email, accountStatus: "active" }).select("_id");
  if (!user) {
    throw new HttpError(400, "Invalid or expired reset code.");
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await User.updateOne({ _id: user._id }, { $set: { passwordHash } });
  await AuthSession.deleteMany({ userId: user._id });
  res.status(200).json({ ok: true, message: "Password updated." });
});
