import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  next(new ApiError(404, `Route not found: ${request.method} ${request.path}`));
};

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      success: false,
      message: "Request validation failed",
      data: error.issues.map(({ path, message }) => ({
        path: path.join("."),
        message,
      })),
    });
    return;
  }

  if (error instanceof ApiError) {
    response
      .status(error.statusCode)
      .json({ success: false, message: error.message });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response
      .status(400)
      .json({ success: false, message: "Malformed JSON request body" });
    return;
  }

  const errorType = error instanceof Error ? error.name : "UnknownError";
  console.error("Unhandled API error type:", errorType);
  response
    .status(500)
    .json({ success: false, message: "Internal server error" });
};
