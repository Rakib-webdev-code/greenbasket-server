import type { Response } from 'express';

interface SuccessBody<T> {
  success: true;
  message?: string;
  data: T;
}

export function sendSuccess<T>(
  response: Response,
  data: T,
  message?: string,
  status = 200,
): Response<SuccessBody<T>> {
  const body: SuccessBody<T> = message
    ? { success: true, message, data }
    : { success: true, data };

  return response.status(status).json(body);
}
