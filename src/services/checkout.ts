import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { computeTotals, roundMoney } from "../lib/pricing.js";
import { ApiError } from "../middleware/error-handler.js";
import { Cart } from "../models/cart.js";
import { Order } from "../models/order.js";
import { Product } from "../models/product.js";
import type { ProductDocument } from "../models/product.js";
import { Store } from "../models/store.js";
import { Transaction } from "../models/transaction.js";
import { User } from "../models/user.js";
import { assertPaymentConfigured, initSslPayment } from "./payments.js";
import { z } from "zod";
import type { WithId } from "../lib/types.js";

export const checkoutInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    phone: z
      .string()
      .trim()
      .min(10)
      .max(30)
      .refine(
        (value) => (value.match(/\d/g)?.length ?? 0) >= 10,
        "Phone number must contain at least 10 digits",
      ),
    address: z.string().trim().min(1).max(1000),
    paymentMethod: z.enum(["cod", "sslcommerz"]),
  })
  .strict();

type CheckoutInput = z.infer<typeof checkoutInput>;
type DecrementedStock = {
  productId: mongoose.Types.ObjectId;
  quantity: number;
};
type CheckoutProduct = WithId<ProductDocument>;

async function newOrderNo(): Promise<string> {
  const today = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const suffix = Array.from(
      randomBytes(4),
      (byte) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[byte % 36],
    ).join("");
    const orderNo = `GB-${today}-${suffix}`;
    if (!(await Order.exists({ orderNo }))) return orderNo;
  }
  throw new ApiError(
    503,
    "Could not allocate an order number; please retry checkout",
  );
}

async function restoreStock(decrements: DecrementedStock[]) {
  await Promise.all(
    decrements.map(({ productId, quantity }) =>
      Product.updateOne({ _id: productId }, { $inc: { stock: quantity } }),
    ),
  );
}

export async function createCheckout(customerId: string, input: CheckoutInput) {
  if (input.paymentMethod === "sslcommerz") assertPaymentConfigured();
  const customerObjectId = new mongoose.Types.ObjectId(customerId);
  const cart = await Cart.findOne({ userId: customerObjectId });
  if (!cart?.items.length) throw new ApiError(400, "Your cart is empty");

  const productIds = cart.items.map((item) => item.productId);
  const products = await Product.find({
    _id: { $in: productIds },
    isActive: true,
  }).lean<CheckoutProduct[]>();
  const productsById = new Map(
    products.map((product: CheckoutProduct) => [
      product._id.toString(),
      product,
    ]),
  );
  const lineItems = cart.items.map((cartItem) => {
    const product = productsById.get(cartItem.productId.toString());
    if (!product || !product.storeId)
      throw new ApiError(
        409,
        `Product ${cartItem.productId.toString()} is no longer available`,
      );
    return { product, quantity: cartItem.quantity };
  });
  if (!lineItems.length) throw new ApiError(400, "Your cart is empty");
  const totals = computeTotals(
    lineItems.map(({ product, quantity }) => ({
      price: product.price,
      discountPrice: product.discountPrice,
      quantity,
    })),
  );
  const stores = await Store.find({
    _id: { $in: lineItems.map(({ product }) => product.storeId) },
  })
    .select("_id")
    .lean<{ _id: mongoose.Types.ObjectId }[]>();
  const storeIds = new Set(stores.map((store) => store._id.toString()));
  const grouped = new Map<string, typeof lineItems>();
  for (const line of lineItems) {
    const storeId = line.product.storeId.toString();
    if (!storeIds.has(storeId))
      throw new ApiError(
        409,
        `Store for ${line.product.name} is no longer available`,
      );
    grouped.set(storeId, [...(grouped.get(storeId) ?? []), line]);
  }

  const decremented: DecrementedStock[] = [];
  const createdOrders: mongoose.Types.ObjectId[] = [];
  let createdTransaction: mongoose.Types.ObjectId | undefined;
  try {
    for (const { product, quantity } of lineItems) {
      const result = await Product.updateOne(
        { _id: product._id, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
      );
      if (result.modifiedCount !== 1)
        throw new ApiError(409, `Not enough stock for ${product.name}`);
      decremented.push({ productId: product._id, quantity });
    }

    const tranId = `GB-${Date.now()}-${randomBytes(5).toString("hex").toUpperCase()}`;
    const orders = [];
    let first = true;
    for (const [storeId, group] of grouped) {
      const subtotal = roundMoney(
        group.reduce(
          (sum, { product, quantity }) => sum + product.price * quantity,
          0,
        ),
      );
      const discount = roundMoney(
        group.reduce(
          (sum, { product, quantity }) =>
            sum +
            (product.price - (product.discountPrice ?? product.price)) *
              quantity,
          0,
        ),
      );
      const deliveryCharge = first ? totals.deliveryCharge : 0;
      first = false;
      const order = await Order.create({
        orderNo: await newOrderNo(),
        customerId: customerObjectId,
        storeId: new mongoose.Types.ObjectId(storeId),
        tranId,
        items: group.map(({ product, quantity }) => ({
          productId: product._id,
          name: product.name,
          image: product.image,
          unit: product.unit,
          price: product.price,
          ...(product.discountPrice == null
            ? {}
            : { discountPrice: product.discountPrice }),
          quantity,
        })),
        subtotal,
        discount,
        deliveryCharge,
        total: roundMoney(subtotal - discount + deliveryCharge),
        delivery: {
          name: input.name,
          phone: input.phone,
          address: input.address,
        },
        paymentMethod: input.paymentMethod,
        paymentStatus: "unpaid",
        status: "pending",
      });
      createdOrders.push(order._id);
      orders.push(order);
    }
    const transaction = await Transaction.create({
      tranId: orders[0].tranId,
      customerId: customerObjectId,
      orderIds: orders.map((order) => order._id),
      orderNos: orders.map((order) => order.orderNo),
      amount: totals.total,
      method: input.paymentMethod,
      status: "unpaid",
    });
    createdTransaction = transaction._id;

    if (input.paymentMethod === "cod") {
      await Cart.updateOne({ _id: cart._id }, { $set: { items: [] } });
      return { orders, transaction };
    }

    const customer = await User.findById(customerObjectId).select("email");
    if (!customer) throw new ApiError(404, "Customer account not found");
    try {
      const gatewayUrl = await initSslPayment({
        tranId: transaction.tranId,
        amount: transaction.amount,
        customerName: input.name,
        customerEmail: customer.email,
        customerPhone: input.phone,
        customerAddress: input.address,
      });
      return { gatewayUrl, tranId: transaction.tranId };
    } catch (error) {
      await Transaction.updateOne(
        { _id: transaction._id, status: "unpaid" },
        { $set: { status: "failed" } },
      );
      await Order.updateMany(
        { _id: { $in: createdOrders } },
        { $set: { status: "cancelled" } },
      );
      await restoreStock(decremented);
      createdOrders.length = 0;
      createdTransaction = undefined;
      decremented.length = 0;
      throw error;
    }
  } catch (error) {
    if (createdTransaction)
      await Transaction.updateOne(
        { _id: createdTransaction },
        { $set: { status: "failed" } },
      );
    if (createdOrders.length)
      await Order.updateMany(
        { _id: { $in: createdOrders } },
        { $set: { status: "cancelled" } },
      );
    await restoreStock(decremented);
    if (createdOrders.length)
      await Order.deleteMany({ _id: { $in: createdOrders } });
    throw error;
  }
}
