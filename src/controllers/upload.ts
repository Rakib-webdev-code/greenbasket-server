import multer from "multer";
import type { RequestHandler } from "express";
import { ApiError } from "../middleware/error-handler.js";
import { sendSuccess } from "../lib/response.js";
import { uploadImage } from "../services/uploads.js";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
export const parseImageUpload: RequestHandler = (request, _response, next) => {
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 3 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
      if (!allowedTypes.has(file.mimetype))
        return callback(
          new ApiError(400, "Only JPEG, PNG, and WebP images are allowed"),
        );
      callback(null, true);
    },
  }).single("file")(request, _response, (error: unknown) => {
    if (error instanceof multer.MulterError)
      return next(
        new ApiError(
          400,
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must be 3 MB or smaller"
            : "Invalid image upload",
        ),
      );
    if (error) return next(error);
    next();
  });
};

export const imageUploadController: RequestHandler = async (
  request,
  response,
) => {
  if (!request.file)
    throw new ApiError(400, 'Image file is required in multipart field "file"');
  sendSuccess(
    response,
    { url: await uploadImage(request.file.buffer) },
    "Image uploaded",
    201,
  );
};
