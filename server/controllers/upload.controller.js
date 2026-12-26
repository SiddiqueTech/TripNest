import { HttpError } from "../utils/httpError.js";
import { storeImage } from "../utils/imageStorage.js";

export function uploadImage(folder) {
  return async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, "An image file is required in the 'image' field.");
    }

    const image = await storeImage(folder, req.file.buffer);
    res.status(201).json({
      ok: true,
      data: image,
    });
  };
}
