import type { RequestHandler } from "express";
import { sendSuccess } from "../lib/response.js";
import { checkoutInput, createCheckout } from "../services/checkout.js";
export const checkoutController: RequestHandler = async (req, res) => {
  const result = await createCheckout(
    req.user!.id,
    checkoutInput.parse(req.body),
  );
  sendSuccess(res, result, "Checkout created", 201);
};
