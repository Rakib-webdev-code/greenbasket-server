import { Router } from "express";
import {
  forgotPasswordController,
  googleLoginController,
  loginController,
  logoutController,
  meController,
  registerController,
  resetPasswordController,
} from "../controllers/auth.js";
import { verifyAuth } from "../middleware/auth.js";
import {
  authRateLimit,
  passwordResetRateLimit,
} from "../middleware/rate-limit.js";

const authRouter = Router();
authRouter.post("/register", authRateLimit, registerController);
authRouter.post("/login", authRateLimit, loginController);
authRouter.post("/google", authRateLimit, googleLoginController);
authRouter.post(
  "/forgot-password",
  passwordResetRateLimit,
  forgotPasswordController,
);
authRouter.post(
  "/reset-password",
  passwordResetRateLimit,
  resetPasswordController,
);
authRouter.post("/logout", verifyAuth, logoutController);
authRouter.get("/me", verifyAuth, meController);

export { authRouter };
