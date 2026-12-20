import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { ApiError } from "../middleware/error-handler.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import { Transaction } from "../models/transaction.js";
import { User } from "../models/user.js";
import type { UserDocument } from "../models/user.js";
import type { WithId } from "../lib/types.js";
import { z } from "zod";

export const managerStatusInput = z
  .object({ status: z.enum(["active", "inactive"]) })
  .strict();
type ManagerRow = {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  status: "active" | "inactive";
  createdAt: Date;
  store: { _id: mongoose.Types.ObjectId; name: string } | null;
  productCount: number;
};
export async function listAdminManagers() {
  const pipeline: PipelineStage[] = [
    { $match: { role: "manager" } },
    {
      $lookup: {
        from: Store.collection.name,
        localField: "_id",
        foreignField: "managerId",
        as: "storeRows",
      },
    },
    { $unwind: { path: "$storeRows", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: Product.collection.name,
        let: { storeId: "$storeRows._id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$storeId", "$$storeId"] } } },
          { $count: "count" },
        ],
        as: "productRows",
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        email: 1,
        status: 1,
        createdAt: 1,
        store: {
          $cond: [
            { $ifNull: ["$storeRows._id", false] },
            { _id: "$storeRows._id", name: "$storeRows.name" },
            null,
          ],
        },
        productCount: {
          $ifNull: [{ $arrayElemAt: ["$productRows.count", 0] }, 0],
        },
      },
    },
    { $sort: { createdAt: -1 } },
  ];
  return User.aggregate<ManagerRow>(pipeline);
}
export async function setManagerStatus(
  id: string,
  status: z.infer<typeof managerStatusInput>["status"],
) {
  if (!mongoose.isValidObjectId(id))
    throw new ApiError(404, "Manager not found");
  const manager = await User.findOneAndUpdate(
    { _id: id, role: "manager" },
    { $set: { status } },
    { new: true, runValidators: true },
  )
    .select("_id name email status createdAt")
    .lean<
      | (WithId<Pick<UserDocument, "name" | "email" | "status">> & {
          createdAt: Date;
        })
      | null
    >();
  if (!manager) throw new ApiError(404, "Manager not found");
  return manager;
}
const transactionStatus = z.enum(["paid", "unpaid", "failed", "cancelled"]);
export const adminTransactionQuery = z
  .object({
    status: transactionStatus.optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
type TransactionRow = {
  tranId: string;
  orderNos: string[];
  customer: { name: string; email: string };
  amount: number;
  method: "cod" | "sslcommerz";
  status: "paid" | "unpaid" | "failed" | "cancelled";
  createdAt: Date;
  paidAt?: Date;
};
export async function listAdminTransactions(
  input: z.infer<typeof adminTransactionQuery>,
) {
  const match: Record<string, unknown> = {};
  if (input.status) match.status = input.status;
  const offset = (input.page - 1) * input.limit;
  const rowsPipeline: PipelineStage[] = [
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $skip: offset },
    { $limit: input.limit },
    {
      $lookup: {
        from: User.collection.name,
        localField: "customerId",
        foreignField: "_id",
        as: "customerRow",
      },
    },
    { $unwind: { path: "$customerRow", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        tranId: 1,
        orderNos: 1,
        customer: {
          name: { $ifNull: ["$customerRow.name", ""] },
          email: { $ifNull: ["$customerRow.email", ""] },
        },
        amount: 1,
        method: 1,
        status: 1,
        createdAt: 1,
        paidAt: 1,
      },
    },
  ];
  const countPipeline: PipelineStage[] = [
    { $match: match },
    { $count: "total" },
  ];
  const [items, count] = await Promise.all([
    Transaction.aggregate<TransactionRow>(rowsPipeline),
    Transaction.aggregate<{ total: number }>(countPipeline),
  ]);
  const total = count[0]?.total ?? 0;
  return {
    items,
    meta: {
      total,
      page: input.page,
      pages: Math.ceil(total / input.limit),
      limit: input.limit,
    },
  };
}
