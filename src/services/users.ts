import mongoose from "mongoose";
import { z } from "zod";
import { ApiError } from "../middleware/error-handler.js";
import { User } from "../models/user.js";
import type { UserDocument } from "../models/user.js";
import type { WithId } from "../lib/types.js";

export const profilePatchInput = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    photoURL: z.union([z.string().url(), z.literal("")]).optional(),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(1000).optional(),
  })
  .strict();
export type UserProfile = WithId<
  Pick<
    UserDocument,
    "name" | "email" | "photoURL" | "phone" | "address" | "role" | "status"
  >
> & { createdAt: Date };
const profileFields =
  "_id name email photoURL phone address role status createdAt";
export async function getUserProfile(id: string) {
  const profile = await User.findById(new mongoose.Types.ObjectId(id))
    .select(profileFields)
    .lean<UserProfile | null>();
  if (!profile) throw new ApiError(404, "User not found");
  return profile;
}
export async function updateUserProfile(
  id: string,
  input: z.infer<typeof profilePatchInput>,
) {
  const profile = await User.findByIdAndUpdate(
    new mongoose.Types.ObjectId(id),
    { $set: input },
    { new: true, runValidators: true },
  )
    .select(profileFields)
    .lean<UserProfile | null>();
  if (!profile) throw new ApiError(404, "User not found");
  return profile;
}
