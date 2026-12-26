import dotenv from "dotenv";

dotenv.config();

const parseOrigins = (value) =>
  (value || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  mongodbUri: process.env.MONGODB_URI || "",
  dbName: process.env.MONGODB_DB_NAME || "tripnest",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || "",
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || "",
  seedDemoEmail: process.env.SEED_DEMO_EMAIL || "",
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD || "",
};

export function assertStrongJwtSecret(secret) {
  const distinctCharacters = new Set(secret || "").size;
  if (!secret || secret.length < 32 || distinctCharacters < 16 || /[<>\s]/.test(secret)) {
    throw new Error(
      "JWT_SECRET must be a strong random value of at least 32 characters. Generate one with a cryptographically secure random generator."
    );
  }
}
