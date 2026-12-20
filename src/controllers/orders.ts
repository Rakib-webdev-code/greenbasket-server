import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../lib/response.js";
import {
  cancelCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
  orderStatusFilter,
} from "../services/orders.js";
const idParams = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid order id") })
  .strict();
const listQuery = z.object({ status: orderStatusFilter.optional() }).strict();
export const customerOrdersController: RequestHandler = async (req, res) =>
  sendSuccess(res, {
    items: await listCustomerOrders(
      req.user!.id,
      listQuery.parse(req.query).status,
    ),
  });
export const customerOrderController: RequestHandler = async (req, res) =>
  sendSuccess(res, {
    order: await getCustomerOrder(req.user!.id, idParams.parse(req.params).id),
  });
export const cancelCustomerOrderController: RequestHandler = async (req, res) =>
  sendSuccess(
    res,
    {
      order: await cancelCustomerOrder(
        req.user!.id,
        idParams.parse(req.params).id,
      ),
    },
    "Order cancelled",
  );
