import type { RequestHandler } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { sendSuccess } from "../lib/response.js";
import { ApiError } from "../middleware/error-handler.js";
import {
  completeSuccessfulPayment,
  failPayment,
  getPaymentStatus,
  type CallbackFields,
} from "../services/payments.js";

const callbackSchema = z
  .object({
    tran_id: z.string().trim().min(1).max(30),
    val_id: z.string().trim().max(50).optional(),
    amount: z.preprocess(
      (value) => (value === "" || value === undefined ? undefined : value),
      z.coerce.number().positive().max(100000000).optional(),
    ),
    currency: z.string().max(3).optional(),
    bank_tran_id: z.string().max(80).optional(),
    status: z.string().max(20).optional(),
  })
  .passthrough();
function callbackFields(body: unknown): CallbackFields {
  const parsed = callbackSchema.parse(body);
  return {
    tranId: parsed.tran_id,
    ...(parsed.val_id ? { valId: parsed.val_id } : {}),
    ...(parsed.amount === undefined ? {} : { amount: parsed.amount }),
    ...(parsed.currency ? { currency: parsed.currency } : {}),
    ...(parsed.bank_tran_id ? { bankTranId: parsed.bank_tran_id } : {}),
    ...(parsed.status ? { status: parsed.status } : {}),
  };
}
function clientResult(path: "success" | "fail" | "cancel", tranId?: string) {
  const target = new URL(`/payment/${path}`, env.CLIENT_URL);
  if (tranId) target.searchParams.set("tranId", tranId);
  return target.toString();
}
export const paymentSuccessController: RequestHandler = async (req, res) => {
  let fields: CallbackFields | undefined;
  try {
    fields = callbackFields(req.body);
    const status = await completeSuccessfulPayment(fields);
    res.redirect(
      303,
      clientResult(status === "paid" ? "success" : "fail", fields.tranId),
    );
  } catch {
    res.redirect(303, clientResult("fail", fields?.tranId));
  }
};
export const paymentFailController: RequestHandler = async (req, res) => {
  let fields: CallbackFields | undefined;
  let path: "success" | "fail" | "cancel" = "fail";
  try {
    fields = callbackFields(req.body);
    const status = await failPayment(fields, "failed");
    path =
      status === "paid"
        ? "success"
        : status === "cancelled"
          ? "cancel"
          : "fail";
  } catch {
    /* Always return the shopper to a payment result page. */
  }
  res.redirect(303, clientResult(path, fields?.tranId));
};
export const paymentCancelController: RequestHandler = async (req, res) => {
  let fields: CallbackFields | undefined;
  let path: "success" | "fail" | "cancel" = "cancel";
  try {
    fields = callbackFields(req.body);
    const status = await failPayment(fields, "cancelled");
    path =
      status === "paid" ? "success" : status === "failed" ? "fail" : "cancel";
  } catch {
    /* Always return the shopper to a payment result page. */
  }
  res.redirect(303, clientResult(path, fields?.tranId));
};
export const paymentIpnController: RequestHandler = async (req, res) => {
  const fields = callbackFields(req.body);
  const gatewayStatus = fields.status?.toUpperCase();
  const status =
    gatewayStatus === "FAILED"
      ? await failPayment(fields, "failed")
      : ["CANCEL", "CANCELLED", "CANCELED"].includes(gatewayStatus ?? "")
        ? await failPayment(fields, "cancelled")
        : await completeSuccessfulPayment(fields);
  if (status !== "paid" && status !== "failed" && status !== "cancelled")
    throw new ApiError(409, "Payment is no longer payable");
  sendSuccess(res, { received: true, status });
};
const statusParams = z
  .object({ tranId: z.string().trim().min(1).max(30) })
  .strict();
export const paymentStatusController: RequestHandler = async (req, res) => {
  const { tranId } = statusParams.parse(req.params);
  sendSuccess(res, {
    transaction: await getPaymentStatus(tranId, req.user!.id),
  });
};
