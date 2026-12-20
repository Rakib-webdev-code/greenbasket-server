import { env } from "../config/env.js";
import mongoose from "mongoose";
import { ApiError } from "../middleware/error-handler.js";
import { Cart } from "../models/cart.js";
import { Order } from "../models/order.js";
import { Product } from "../models/product.js";
import { Transaction } from "../models/transaction.js";

const gatewayBase = () =>
  env.SSLC_IS_LIVE
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";
export function assertPaymentConfigured() {
  if (!env.SSLC_STORE_ID || !env.SSLC_STORE_PASSWORD || !env.SERVER_URL)
    throw new ApiError(503, "SSLCommerz payment is not configured");
}
function callbackUrl(name: "success" | "fail" | "cancel" | "ipn") {
  return `${env.SERVER_URL!.replace(/\/+$/, "")}/api/payments/${name}`;
}
type GatewayInitResponse = {
  status?: string;
  GatewayPageURL?: string;
  failedreason?: string;
};
export type InitSslPaymentInput = {
  tranId: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
};
export async function initSslPayment(
  input: InitSslPaymentInput,
): Promise<string> {
  assertPaymentConfigured();
  const form = new URLSearchParams({
    store_id: env.SSLC_STORE_ID!,
    store_passwd: env.SSLC_STORE_PASSWORD!,
    total_amount: input.amount.toFixed(2),
    currency: "BDT",
    tran_id: input.tranId,
    success_url: callbackUrl("success"),
    fail_url: callbackUrl("fail"),
    cancel_url: callbackUrl("cancel"),
    ipn_url: callbackUrl("ipn"),
    cus_name: input.customerName,
    cus_email: input.customerEmail,
    cus_phone: input.customerPhone,
    cus_add1: input.customerAddress.slice(0, 200),
    cus_city: (
      input.customerAddress.split(",").at(-1)?.trim() || input.customerAddress
    ).slice(0, 50),
    cus_country: "Bangladesh",
    product_name: "GreenBasket grocery order",
    product_category: "Groceries",
    product_profile: "general",
    shipping_method: "NO",
  });
  let response: Response;
  try {
    response = await fetch(`${gatewayBase()}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(
      502,
      "Could not connect to SSLCommerz; please retry checkout",
    );
  }
  const result = (await response
    .json()
    .catch(() => null)) as GatewayInitResponse | null;
  if (!response.ok || result?.status !== "SUCCESS" || !result.GatewayPageURL)
    throw new ApiError(502, "SSLCommerz could not start the payment");
  return result.GatewayPageURL;
}

export type CallbackFields = {
  tranId: string;
  valId?: string;
  amount?: number;
  currency?: string;
  bankTranId?: string;
  status?: string;
};
type ValidationResult = {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  bank_tran_id?: string;
  [key: string]: unknown;
};
function safeGatewayResponse(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Record<string, unknown>;
  const allowed: Record<string, string> = {};
  for (const field of [
    "status",
    "tran_id",
    "val_id",
    "bank_tran_id",
    "card_type",
    "card_issuer",
    "card_brand",
    "currency",
  ]) {
    const entry = source[field];
    if (typeof entry === "string") allowed[field] = entry.slice(0, 180);
  }
  return JSON.stringify(allowed).slice(0, 1900);
}
async function validateGateway(
  fields: CallbackFields,
  expectedAmount: number,
  acceptedStatuses: readonly string[],
): Promise<ValidationResult> {
  assertPaymentConfigured();
  if (!fields.valId)
    throw new ApiError(400, "SSLCommerz validation id is missing");
  const url = new URL(`${gatewayBase()}/validator/api/validationserverAPI.php`);
  url.searchParams.set("val_id", fields.valId);
  url.searchParams.set("store_id", env.SSLC_STORE_ID!);
  url.searchParams.set("store_passwd", env.SSLC_STORE_PASSWORD!);
  url.searchParams.set("format", "json");
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ApiError(502, "Could not validate payment with SSLCommerz");
  }
  const result = (await response
    .json()
    .catch(() => null)) as ValidationResult | null;
  if (!response.ok || !result)
    throw new ApiError(502, "Could not validate payment with SSLCommerz");
  const amount = Number(result.amount);
  const status = result.status?.toUpperCase() ?? "";
  if (
    !acceptedStatuses.includes(status) ||
    result.tran_id !== fields.tranId ||
    result.val_id !== fields.valId ||
    !Number.isFinite(amount) ||
    Math.abs(amount - expectedAmount) > 0.01 ||
    result.currency !== "BDT"
  ) {
    throw new ApiError(
      400,
      "SSLCommerz payment validation did not match this order",
    );
  }
  return result;
}
async function transactionForCallback(tranId: string) {
  const transaction = await Transaction.findOne({ tranId });
  if (!transaction || transaction.method !== "sslcommerz")
    throw new ApiError(404, "Payment transaction not found");
  return transaction;
}
async function cancelOrdersAndRestoreStock(
  orderIds: mongoose.Types.ObjectId[],
) {
  for (const id of orderIds) {
    const order = await Order.findOneAndUpdate(
      { _id: id, status: { $ne: "cancelled" } },
      { $set: { status: "cancelled", paymentStatus: "unpaid" } },
      { new: true },
    ).select("items");
    if (!order) continue;
    for (const item of order.items)
      await Product.updateOne(
        { _id: item.productId },
        { $inc: { stock: item.quantity } },
      );
  }
}
export async function completeSuccessfulPayment(fields: CallbackFields) {
  const transaction = await transactionForCallback(fields.tranId);
  if (transaction.status === "paid") {
    await Order.updateMany(
      { tranId: fields.tranId, status: { $ne: "cancelled" } },
      { $set: { paymentStatus: "paid" } },
    );
    await Cart.updateOne(
      { userId: transaction.customerId },
      { $set: { items: [] } },
    );
    return "paid" as const;
  }
  if (transaction.status !== "unpaid") return transaction.status;
  const validation = await validateGateway(fields, transaction.amount, [
    "VALID",
    "VALIDATED",
  ]);
  const changed = await Transaction.updateOne(
    { _id: transaction._id, status: "unpaid" },
    {
      $set: {
        status: "paid",
        valId: validation.val_id ?? fields.valId,
        bankTranId: validation.bank_tran_id ?? fields.bankTranId,
        paidAt: new Date(),
        gatewayResponse: safeGatewayResponse(validation),
      },
    },
  );
  if (changed.modifiedCount === 1) {
    await Order.updateMany(
      { tranId: fields.tranId, status: { $ne: "cancelled" } },
      { $set: { paymentStatus: "paid" } },
    );
    await Cart.updateOne(
      { userId: transaction.customerId },
      { $set: { items: [] } },
    );
    return "paid" as const;
  }
  return (
    (await Transaction.findById(transaction._id).select("status"))?.status ??
    "failed"
  );
}
export async function failPayment(
  fields: CallbackFields,
  status: "failed" | "cancelled",
) {
  const transaction = await transactionForCallback(fields.tranId);
  if (transaction.status === "paid") return "paid" as const;
  const acceptedStatuses =
    status === "failed" ? ["FAILED"] : ["CANCEL", "CANCELLED", "CANCELED"];
  const validation = await validateGateway(
    fields,
    transaction.amount,
    acceptedStatuses,
  );
  if (
    fields.status &&
    fields.status.toUpperCase() !== validation.status?.toUpperCase()
  ) {
    throw new ApiError(
      400,
      "SSLCommerz callback status did not match gateway validation",
    );
  }
  if (transaction.status === "failed" || transaction.status === "cancelled") {
    await cancelOrdersAndRestoreStock(transaction.orderIds);
    return transaction.status;
  }
  if (transaction.status !== "unpaid") return transaction.status;
  const changed = await Transaction.updateOne(
    { _id: transaction._id, status: "unpaid" },
    {
      $set: {
        status,
        valId: validation.val_id,
        bankTranId: validation.bank_tran_id ?? fields.bankTranId,
        gatewayResponse: safeGatewayResponse(validation),
      },
    },
  );
  if (changed.modifiedCount === 1) {
    await cancelOrdersAndRestoreStock(transaction.orderIds);
    return status;
  }
  return (
    (await Transaction.findById(transaction._id).select("status"))?.status ??
    status
  );
}
export async function getPaymentStatus(tranId: string, customerId: string) {
  type PaymentStatusRow = {
    tranId: string;
    orderNos: string[];
    amount: number;
    method: "cod" | "sslcommerz";
    status: "paid" | "unpaid" | "failed" | "cancelled";
    paidAt?: Date;
    createdAt: Date;
  };
  const transaction = await Transaction.findOne({ tranId, customerId })
    .select("tranId orderNos amount method status paidAt createdAt")
    .lean<PaymentStatusRow | null>();
  if (!transaction) throw new ApiError(404, "Payment transaction not found");
  return transaction;
}
export async function verifyIpn(fields: CallbackFields) {
  return completeSuccessfulPayment(fields);
}
