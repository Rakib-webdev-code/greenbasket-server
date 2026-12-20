import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { OAuth2Client } from "google-auth-library";
import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { connectDatabase } from "../config/database.js";
import { ApiError } from "../middleware/error-handler.js";
import { Store } from "../models/store.js";
import { User } from "../models/user.js";

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(254),
    photoURL: z.string().url().optional(),
    password: z
      .string()
      .min(6)
      .max(128)
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/[a-z]/, "Password must contain a lowercase letter"),
    role: z.enum(["customer", "manager"]),
  })
  .strict();
export const loginSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();
export const googleLoginSchema = z
  .object({
    idToken: z.string().min(1).max(10000),
    role: z.enum(["customer", "manager"]).default("customer"),
  })
  .strict();
const googleClient = new OAuth2Client();
export const forgotPasswordSchema = z
  .object({ email: z.string().trim().email().max(254) })
  .strict();
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1).max(200),
    password: z
      .string()
      .min(6)
      .max(128)
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/[a-z]/, "Password must contain a lowercase letter"),
  })
  .strict();
export const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for that email, password reset instructions have been sent.";

function makeResetMailer() {
  if (
    !env.SMTP_HOST ||
    !env.SMTP_PORT ||
    !env.SMTP_USER ||
    !env.SMTP_PASS ||
    !env.MAIL_FROM
  )
    return null;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await connectDatabase();
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    "+passwordHash",
  );
  if (!user?.passwordHash) return;
  const token = randomBytes(32).toString("hex");
  user.resetTokenHash = createHash("sha256").update(token).digest("hex");
  user.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();
  const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const mailer = makeResetMailer();
  if (mailer)
    await mailer.sendMail({
      from: env.MAIL_FROM,
      to: user.email,
      subject: "Reset your GreenBasket password",
      text: `Reset your password within 15 minutes: ${link}`,
    });
  else if (env.NODE_ENV === "development")
    console.info("Password reset email delivery is not configured.");
}

export async function resetPassword(
  token: string,
  password: string,
): Promise<void> {
  await connectDatabase();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpires: { $gt: new Date() },
  }).select("+resetTokenHash +resetTokenExpires");
  if (!user)
    throw new ApiError(400, "Password reset token is invalid or expired");
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  photoURL: string;
  role: "admin" | "manager" | "customer";
  status: "active" | "inactive";
}

function toPublicUser(user: {
  id?: string;
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  photoURL?: string;
  role: PublicUser["role"];
  status: PublicUser["status"];
}): PublicUser {
  return {
    id: user.id ?? user._id.toString(),
    name: user.name,
    email: user.email,
    photoURL: user.photoURL ?? "",
    role: user.role,
    status: user.status,
  };
}

export function createAuthCookieToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

export async function register(
  input: z.infer<typeof registerSchema>,
): Promise<PublicUser> {
  await connectDatabase();
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({
      name: input.name,
      email: input.email.toLowerCase(),
      photoURL: input.photoURL ?? "",
      passwordHash,
      role: input.role,
    });
    if (input.role === "manager") {
      await Store.create({ name: `${user.name}'s Store`, managerId: user._id });
    }
    return toPublicUser(user);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new ApiError(409, "An account with this email already exists");
    }
    throw error;
  }
}

export async function login(
  input: z.infer<typeof loginSchema>,
): Promise<PublicUser> {
  await connectDatabase();
  const user = await User.findOne({ email: input.email.toLowerCase() }).select(
    "+passwordHash",
  );
  if (
    !user ||
    !(await bcrypt.compare(input.password, user.passwordHash as string))
  ) {
    throw new ApiError(401, "Invalid email or password");
  }
  if (user.status !== "active")
    throw new ApiError(403, "This account is inactive");
  return toPublicUser(user);
}

export async function getCurrentUser(
  token: string | undefined,
): Promise<PublicUser> {
  if (!token) throw new ApiError(401, "Authentication required");
  let userId: string;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === "string" || typeof payload.sub !== "string")
      throw new Error("Invalid token");
    userId = payload.sub;
  } catch {
    throw new ApiError(401, "Authentication required");
  }
  await connectDatabase();
  const user = await User.findById(userId);
  if (!user) throw new ApiError(401, "Authentication required");
  if (user.status !== "active")
    throw new ApiError(403, "This account is inactive");
  return toPublicUser(user);
}

export async function googleLogin(
  input: z.infer<typeof googleLoginSchema>,
): Promise<PublicUser> {
  if (!env.GOOGLE_CLIENT_ID)
    throw new ApiError(503, "Google sign-in is not configured");
  let payload;
  try {
    payload = (
      await googleClient.verifyIdToken({
        idToken: input.idToken,
        audience: env.GOOGLE_CLIENT_ID,
      })
    ).getPayload();
  } catch {
    throw new ApiError(401, "Invalid Google ID token");
  }
  if (!payload?.sub || !payload.email || !payload.email_verified)
    throw new ApiError(401, "Google account email is not verified");
  await connectDatabase();
  const existing = await User.findOne({
    $or: [{ googleId: payload.sub }, { email: payload.email.toLowerCase() }],
  });
  if (existing) {
    if (existing.status !== "active")
      throw new ApiError(403, "This account is inactive");
    return toPublicUser(existing);
  }
  try {
    const user = await User.create({
      name: payload.name?.trim() || payload.email,
      email: payload.email.toLowerCase(),
      photoURL: payload.picture ?? "",
      googleId: payload.sub,
      role: input.role,
    });
    if (input.role === "manager")
      await Store.create({ name: `${user.name}'s Store`, managerId: user._id });
    return toPublicUser(user);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      const racedUser = await User.findOne({
        email: payload.email.toLowerCase(),
      });
      if (racedUser?.status === "active") return toPublicUser(racedUser);
      if (racedUser) throw new ApiError(403, "This account is inactive");
      throw new ApiError(409, "Unable to create Google account");
    }
    throw error;
  }
}
