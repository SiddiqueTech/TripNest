import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);

/**
 * Connects Mongoose to MongoDB Atlas using MONGODB_URI from server/.env.
 * Never logs credentials or connection strings.
 */
export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is not set. Add it to server/.env before connecting.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const conn = await mongoose.connect(env.mongodbUri, {
    dbName: env.dbName,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`);
  return conn.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
