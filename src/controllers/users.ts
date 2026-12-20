import type { RequestHandler } from "express";
import { sendSuccess } from "../lib/response.js";
import {
  getUserProfile,
  profilePatchInput,
  updateUserProfile,
} from "../services/users.js";
export const getMyProfileController: RequestHandler = async (req, res) =>
  sendSuccess(res, await getUserProfile(req.user!.id));
export const patchMyProfileController: RequestHandler = async (req, res) =>
  sendSuccess(
    res,
    await updateUserProfile(req.user!.id, profilePatchInput.parse(req.body)),
  );
