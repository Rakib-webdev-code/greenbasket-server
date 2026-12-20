import { Router } from "express";
import {
  imageUploadController,
  parseImageUpload,
} from "../controllers/upload.js";
import { verifyAuth } from "../middleware/auth.js";
import { imageUploadRateLimit } from "../middleware/rate-limit.js";

const uploadRouter = Router();
uploadRouter.post(
  "/image",
  verifyAuth,
  imageUploadRateLimit,
  parseImageUpload,
  imageUploadController,
);
export { uploadRouter };
