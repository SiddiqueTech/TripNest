import express from "express";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import destinationRoutes from "./routes/destination.routes.js";
import healthRoutes from "./routes/health.routes.js";
import newsletterRoutes from "./routes/newsletter.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import tourRoutes from "./routes/tour.routes.js";
import userRoutes from "./routes/user.routes.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const app = express();
const legacyImageDirectory = fileURLToPath(new URL("../public/images/", import.meta.url));
const uploadDirectory = fileURLToPath(new URL("./uploads/", import.meta.url));

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, message: "Too many requests, please try again later." },
  })
);

app.use(express.json({ limit: "100kb" }));

const imageResourcePolicy = helmet.crossOriginResourcePolicy({ policy: "cross-origin" });
app.use("/images", imageResourcePolicy, express.static(legacyImageDirectory, { dotfiles: "deny", index: false }));
app.use("/uploads", imageResourcePolicy, express.static(uploadDirectory, { dotfiles: "deny", index: false }));
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/tours", tourRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/user", userRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
