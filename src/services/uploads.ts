import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { ApiError } from "../middleware/error-handler.js";

export async function uploadImage(buffer: Buffer): Promise<string> {
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new ApiError(503, "Image uploads are not configured");
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "greenbasket", resource_type: "image" },
      (error, result) => {
        if (error || !result?.secure_url)
          return reject(new ApiError(502, "Image upload failed"));
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}
