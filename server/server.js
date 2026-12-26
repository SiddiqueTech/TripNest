import app from "./app.js";
import { connectDB } from "./config/db.js";
import { assertStrongJwtSecret, env } from "./config/env.js";

async function startServer() {
  try {
    assertStrongJwtSecret(env.jwtSecret);
    await connectDB();
    app.listen(env.port, () => {
      console.log(`TripNest API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    const safeMessage = String(error?.message || "Database connection failed").replace(
      /mongodb(\+srv)?:\/\/\S+/gi,
      "[REDACTED_URI]"
    );
    console.error("Failed to start server:", safeMessage);
    process.exit(1);
  }
}

startServer();
