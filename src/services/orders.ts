import mongoose from "mongoose";
import { ApiError } from "../middleware/error-handler.js";
import { Order } from "../models/order.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import { Transaction } from "../models/transaction.js";
import type { OrderDocument } from "../models/order.js";
import type { StoreDocument } from "../models/store.js";
import type { WithId } from "../lib/types.js";
import { z } from "zod";

export const orderStatusFilter = z.enum([
  "pending",
  "confirmed",
  "processing",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
]);
const orderStatuses = [
  "pending",
  "confirmed",
  "processing",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
type StoreWithName = WithId<Pick<StoreDocument, "name" | "address">>;
type CustomerOrder = WithId<Omit<OrderDocument, "storeId">> & {
  storeId: StoreWithName;
};

export async function listCustomerOrders(
  customerId: string,
  status?: z.infer<typeof orderStatusFilter>,
) {
  const filter = {
    customerId: new mongoose.Types.ObjectId(customerId),
    ...(status ? { status } : {}),
  };
  return Order.find(filter)
    .populate<{ storeId: StoreWithName }>("storeId", "name address")
    .sort({ createdAt: -1 })
    .lean<CustomerOrder[]>();
}
export async function getCustomerOrder(customerId: string, id: string) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Order not found");
  const order = await Order.findOne({
    _id: id,
    customerId: new mongoose.Types.ObjectId(customerId),
  })
    .populate<{ storeId: StoreWithName }>("storeId", "name address")
    .lean<CustomerOrder | null>();
  if (!order) throw new ApiError(404, "Order not found");
  return order;
}
async function restoreOrderStock(order: {
  items: Array<{ productId: mongoose.Types.ObjectId; quantity: number }>;
}) {
  for (const item of order.items)
    await Product.updateOne(
      { _id: item.productId },
      { $inc: { stock: item.quantity } },
    );
}
export async function cancelCustomerOrder(customerId: string, id: string) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Order not found");
  const owner = new mongoose.Types.ObjectId(customerId);
  const order = await Order.findOneAndUpdate(
    { _id: id, customerId: owner, status: { $in: ["pending", "confirmed"] } },
    { $set: { status: "cancelled" } },
    { new: true },
  );
  if (!order) {
    if (!(await Order.exists({ _id: id, customerId: owner })))
      throw new ApiError(404, "Order not found");
    throw new ApiError(
      400,
      "Only pending or confirmed orders can be cancelled",
    );
  }
  await restoreOrderStock(order);
  const activeOrder = await Order.exists({
    tranId: order.tranId,
    status: { $ne: "cancelled" },
  });
  if (!activeOrder)
    await Transaction.updateOne(
      { tranId: order.tranId, status: "unpaid" },
      { $set: { status: "cancelled" } },
    );
  return order;
}

export const managerOrderQuery = z
  .object({ status: orderStatusFilter.optional() })
  .strict();
export const managerOrderStatusInput = z
  .object({ status: orderStatusFilter })
  .strict();
type CustomerWithName = { _id: mongoose.Types.ObjectId; name: string };
type ManagerOrder = WithId<Omit<OrderDocument, "customerId" | "storeId">> & {
  customerId: CustomerWithName;
  storeId: mongoose.Types.ObjectId;
};
const nextStatuses: Record<
  (typeof orderStatuses)[number],
  readonly (typeof orderStatuses)[number][]
> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_delivery"],
  ready_for_delivery: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};
export function canTransitionOrderStatus(
  from: z.infer<typeof orderStatusFilter>,
  to: z.infer<typeof orderStatusFilter>,
): boolean {
  return nextStatuses[from].includes(to);
}
async function ownManagerStore(managerId: string) {
  const store = await Store.findOne({
    managerId: new mongoose.Types.ObjectId(managerId),
  })
    .select("_id")
    .lean<{ _id: mongoose.Types.ObjectId } | null>();
  if (!store) throw new ApiError(404, "Store not found");
  return store;
}
export async function listManagerOrders(
  managerId: string,
  status?: z.infer<typeof orderStatusFilter>,
) {
  const store = await ownManagerStore(managerId);
  return Order.find({ storeId: store._id, ...(status ? { status } : {}) })
    .populate<{ customerId: CustomerWithName }>("customerId", "name")
    .sort({ createdAt: -1 })
    .lean<ManagerOrder[]>();
}
export async function updateManagerOrderStatus(
  managerId: string,
  id: string,
  status: z.infer<typeof orderStatusFilter>,
) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Order not found");
  const store = await ownManagerStore(managerId);
  const order = await Order.findOne({ _id: id, storeId: store._id });
  if (!order) throw new ApiError(404, "Order not found");
  if (
    !canTransitionOrderStatus(
      order.status as (typeof orderStatuses)[number],
      status,
    )
  )
    throw new ApiError(
      400,
      `Order cannot move from ${order.status} to ${status}`,
    );
  const update: { status: typeof status; paymentStatus?: "paid" } = { status };
  if (status === "delivered" && order.paymentMethod === "cod")
    update.paymentStatus = "paid";
  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, storeId: store._id, status: order.status },
    { $set: update },
    { new: true },
  );
  if (!updatedOrder)
    throw new ApiError(409, "Order status changed; refresh and try again");
  if (status === "cancelled") {
    await restoreOrderStock(updatedOrder);
    const activeOrder = await Order.exists({
      tranId: updatedOrder.tranId,
      status: { $ne: "cancelled" },
    });
    if (!activeOrder)
      await Transaction.updateOne(
        { tranId: updatedOrder.tranId, status: "unpaid" },
        { $set: { status: "cancelled" } },
      );
  }
  if (status === "delivered" && updatedOrder.paymentMethod === "cod") {
    await Transaction.updateOne(
      { tranId: updatedOrder.tranId, method: "cod", status: "unpaid" },
      { $set: { status: "paid", paidAt: new Date() } },
    );
  }
  return updatedOrder;
}
