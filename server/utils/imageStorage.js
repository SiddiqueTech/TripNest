import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { link, mkdir, open, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { HttpError } from "./httpError.js";

const uploadsRoot = fileURLToPath(new URL("../uploads/", import.meta.url));
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_INPUT_PIXELS = 20_000_000;

const imageFormats = {
  jpeg: { extension: ".jpg", encoder: { quality: 85, mozjpeg: true } },
  png: { extension: ".png", encoder: { compressionLevel: 9 } },
  webp: { extension: ".webp", encoder: { quality: 85 } },
};

const uploadFolders = new Set(["tours", "destinations"]);

async function cleanup(operation) {
  try {
    await operation();
  } catch {
    console.warn("Image upload cleanup failed.");
  }
}

export async function normalizeImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new HttpError(400, "An image file is required.");
  }
  if (buffer.length > MAX_FILE_SIZE) {
    throw new HttpError(413, "Image file must not exceed 5 MB.");
  }

  let pipeline;
  let metadata;
  try {
    pipeline = sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_INPUT_PIXELS,
      sequentialRead: true,
    });
    metadata = await pipeline.metadata();
  } catch {
    throw new HttpError(400, "The uploaded file is not a valid supported image.");
  }

  const format = imageFormats[metadata.format];
  if (!format || !metadata.width || !metadata.height || metadata.pages > 1) {
    throw new HttpError(400, "Only single-frame JPEG, PNG, and WebP images are supported.");
  }

  let output;
  try {
    output = await pipeline.rotate().toFormat(metadata.format, format.encoder).toBuffer();
  } catch {
    throw new HttpError(400, "The uploaded image could not be decoded.");
  }

  if (!output.length || output.length > MAX_FILE_SIZE) {
    throw new HttpError(413, "Processed image must not exceed 5 MB.");
  }

  return {
    buffer: output,
    extension: format.extension,
    contentType: metadata.format === "jpeg" ? "image/jpeg" : `image/${metadata.format}`,
  };
}

export async function storeImage(folder, buffer) {
  if (!uploadFolders.has(folder)) {
    throw new HttpError(400, "Invalid image destination.");
  }

  const normalized = await normalizeImage(buffer);
  const directory = path.resolve(uploadsRoot, folder);
  if (path.dirname(directory) !== path.resolve(uploadsRoot)) {
    throw new HttpError(400, "Invalid image destination.");
  }
  await mkdir(directory, { recursive: true });

  const randomName = randomBytes(16).toString("hex");
  const temporaryPath = path.join(directory, `.upload-${randomName}.tmp`);
  const filename = `${randomName}${normalized.extension}`;
  const finalPath = path.join(directory, filename);
  let fileHandle;
  let published = false;

  try {
    fileHandle = await open(temporaryPath, "wx", 0o600);
    await fileHandle.writeFile(normalized.buffer);
    await fileHandle.close();
    fileHandle = undefined;

    await link(temporaryPath, finalPath);
    published = true;
    await unlink(temporaryPath);
  } catch (error) {
    if (fileHandle) {
      await cleanup(() => fileHandle.close());
    }
    await cleanup(() => unlink(temporaryPath));
    if (published) {
      await cleanup(() => unlink(finalPath));
    }
    console.error("Image storage operation failed.");
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(500, "Image upload could not be stored.");
  }

  return {
    path: `/uploads/${folder}/${filename}`,
    contentType: normalized.contentType,
  };
}
