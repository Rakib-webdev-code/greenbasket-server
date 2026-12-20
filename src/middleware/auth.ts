import type { RequestHandler } from "express";
import { ApiError } from "./error-handler.js";
import { getCurrentUser, type PublicUser } from "../services/auth.js";

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export const verifyAuth: RequestHandler = async (request, _response, next) => {
  try {
    request.user = await getCurrentUser(
      request.cookies?.token as string | undefined,
    );
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...roles: PublicUser["role"][]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user)
      return next(new ApiError(401, "Authentication required"));
    if (!roles.includes(request.user.role))
      return next(
        new ApiError(403, "You do not have permission to access this resource"),
      );
    next();
  };
}
