import jwt from "jsonwebtoken";
import { AuthSession, User } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireAuth = asyncHandler(async (req, _res, next) => {
    const authorization = req.get("authorization") || "";
    const match = authorization.match(/^Bearer ([^\s]+)$/i);
    if (!match) {
      throw new HttpError(401, "Authentication required.");
    }

    let payload;
    try {
      payload = jwt.verify(match[1], env.jwtSecret, { algorithms: ["HS256"] });
    } catch {
      throw new HttpError(401, "Invalid or expired authentication token.");
    }

    if (!payload || typeof payload === "string" || !payload.sub || !payload.jti || !payload.exp) {
      throw new HttpError(401, "Invalid or expired authentication token.");
    }

    const session = await AuthSession.exists({
      tokenId: payload.jti,
      userId: payload.sub,
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      throw new HttpError(401, "Invalid or expired authentication token.");
    }

    const user = await User.findById(payload.sub).select(
      "name email role accountStatus phone city savedTours createdAt updatedAt"
    );
    if (!user || user.accountStatus !== "active") {
      throw new HttpError(401, "Invalid or expired authentication token.");
    }

    req.user = {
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
    req.auth = {
      tokenId: payload.jti,
      userId: String(payload.sub),
      expiresAt: new Date(payload.exp * 1000),
    };
    next();
});

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new HttpError(401, "Authentication required."));
  }
  if (req.user.role !== "admin") {
    return next(new HttpError(403, "Administrator access required."));
  }
  return next();
}
