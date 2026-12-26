import multer from "multer";
import { HttpError } from "../utils/httpError.js";

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },
});

export function parseImageUpload(req, res, next) {
  parser.single("image")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new HttpError(413, "Image file must not exceed 5 MB."));
    }

    if (error instanceof multer.MulterError) {
      return next(new HttpError(400, "Invalid image upload request."));
    }

    return next(error);
  });
}
