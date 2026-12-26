import mongoose from "mongoose";
import { env } from "../config/env.js";

/**
 * Returns server health and current MongoDB connection status.
 */
export function getHealth(_req, res) {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    ok: true,
    service: "tripnest-api",
    environment: env.nodeEnv,
    database: dbConnected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
}

export function getReadiness(_req, res) {
  const ready = mongoose.connection.readyState === 1;
  return res.status(ready ? 200 : 503).json({
    ok: ready,
    ready,
    message: ready ? "Service is ready." : "Service is temporarily unavailable.",
  });
}
