import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { sendSuccess } from "../lib/response.js";
import {
  createAuthCookieToken,
  FORGOT_PASSWORD_MESSAGE,
  forgotPasswordSchema,
  getCurrentUser,
  googleLogin,
  googleLoginSchema,
  login,
  loginSchema,
  register,
  registerSchema,
  requestPasswordReset,
  resetPassword,
  resetPasswordSchema,
} from "../services/auth.js";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export const registerController: RequestHandler = async (request, response) => {
  const input = registerSchema.parse(request.body);
  const user = await register(input);
  response.cookie("token", createAuthCookieToken(user.id), cookieOptions);
  sendSuccess(response, { user }, "Account created", 201);
};

export const loginController: RequestHandler = async (request, response) => {
  const input = loginSchema.parse(request.body);
  const user = await login(input);
  response.cookie("token", createAuthCookieToken(user.id), cookieOptions);
  sendSuccess(response, { user }, "Logged in");
};

export const googleLoginController: RequestHandler = async (
  request,
  response,
) => {
  const input = googleLoginSchema.parse(request.body);
  const user = await googleLogin(input);
  response.cookie("token", createAuthCookieToken(user.id), cookieOptions);
  sendSuccess(response, { user }, "Logged in");
};

export const forgotPasswordController: RequestHandler = async (
  request,
  response,
) => {
  const { email } = forgotPasswordSchema.parse(request.body);
  await requestPasswordReset(email);
  sendSuccess(response, {}, FORGOT_PASSWORD_MESSAGE);
};

export const resetPasswordController: RequestHandler = async (
  request,
  response,
) => {
  const { token, password } = resetPasswordSchema.parse(request.body);
  await resetPassword(token, password);
  sendSuccess(response, {}, "Password reset successfully");
};

export const logoutController: RequestHandler = (_request, response) => {
  response.clearCookie("token", cookieOptions);
  sendSuccess(response, {}, "Logged out");
};

export const meController: RequestHandler = async (request, response) => {
  const user = await getCurrentUser(
    request.cookies.token as string | undefined,
  );
  sendSuccess(response, { user });
};
