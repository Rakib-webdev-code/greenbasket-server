import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../lib/response.js";
import {
  addCartItem,
  clearCustomerCart,
  getCustomerCart,
  removeCartItem,
  setCartItem,
} from "../services/cart.js";

const paramsSchema = z
  .object({
    productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product id"),
  })
  .strict();
const addSchema = z
  .object({
    productId: z
      .string()
      .refine((value) => /^[a-f\d]{24}$/i.test(value), "Invalid product id"),
    quantity: z.number().int().min(1).max(999),
  })
  .strict();
const quantitySchema = z
  .object({ quantity: z.number().int().min(1).max(999) })
  .strict();
const userId = (req: Parameters<RequestHandler>[0]) => req.user!.id;
export const getCartController: RequestHandler = async (req, res) =>
  sendSuccess(res, { cart: await getCustomerCart(userId(req)) });
export const addCartController: RequestHandler = async (req, res) => {
  const input = addSchema.parse(req.body);
  sendSuccess(res, {
    cart: await addCartItem(userId(req), input.productId, input.quantity),
  });
};
export const updateCartController: RequestHandler = async (req, res) => {
  const { productId } = paramsSchema.parse(req.params);
  sendSuccess(res, {
    cart: await setCartItem(
      userId(req),
      productId,
      quantitySchema.parse(req.body).quantity,
    ),
  });
};
export const removeCartController: RequestHandler = async (req, res) => {
  const { productId } = paramsSchema.parse(req.params);
  sendSuccess(res, { cart: await removeCartItem(userId(req), productId) });
};
export const clearCartController: RequestHandler = async (req, res) =>
  sendSuccess(res, { cart: await clearCustomerCart(userId(req)) });
