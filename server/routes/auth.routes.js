import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  confirmPasswordReset,
  getMe,
  login,
  logout,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  register,
  registerSchema,
  loginSchema,
  requestPasswordReset,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

router.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, message: "Too many authentication requests. Please try again later." },
  })
);

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", requireAuth, getMe);
router.post("/logout", requireAuth, logout);
router.post(
  "/password-reset/request",
  validate(passwordResetRequestSchema),
  requestPasswordReset
);
router.post(
  "/password-reset/confirm",
  validate(passwordResetConfirmSchema),
  confirmPasswordReset
);

export default router;
