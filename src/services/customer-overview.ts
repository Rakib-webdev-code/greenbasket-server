import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { lastDhakaMonths } from "../lib/reporting-dates.js";
import { Order } from "../models/order.js";
import { Store } from "../models/store.js";

type CustomerStats = {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
};
type StatusRow = { _id: string; count: number };
type SpendingRow = { _id: string; spent: number };
type RecentOrder = {
  _id: mongoose.Types.ObjectId;
  orderNo: string;
  storeName: string;
  createdAt: Date;
  total: number;
  status: string;
  paymentStatus: string;
};
const emptyStats: CustomerStats = {
  totalOrders: 0,
  pendingOrders: 0,
  completedOrders: 0,
  cancelledOrders: 0,
  totalSpent: 0,
};

export async function customerOverview(customerId: string) {
  const id = new mongoose.Types.ObjectId(customerId);
  const { months, start } = lastDhakaMonths(6);
  const statsPipeline: PipelineStage[] = [
    { $match: { customerId: id } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        completedOrders: {
          $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
        },
        totalSpent: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$paymentStatus", "paid"] },
                  { $ne: ["$status", "cancelled"] },
                ],
              },
              "$total",
              0,
            ],
          },
        },
      },
    },
    { $project: { _id: 0 } },
  ];
  const recentPipeline: PipelineStage[] = [
    { $match: { customerId: id } },
    { $sort: { createdAt: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: Store.collection.name,
        localField: "storeId",
        foreignField: "_id",
        as: "storeRow",
      },
    },
    { $unwind: { path: "$storeRow", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        orderNo: 1,
        storeName: { $ifNull: ["$storeRow.name", ""] },
        createdAt: 1,
        total: 1,
        status: 1,
        paymentStatus: 1,
      },
    },
  ];
  const spendingPipeline: PipelineStage[] = [
    {
      $match: {
        customerId: id,
        createdAt: { $gte: start },
        paymentStatus: "paid",
        status: { $ne: "cancelled" },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m",
            date: "$createdAt",
            timezone: "Asia/Dhaka",
          },
        },
        spent: { $sum: "$total" },
      },
    },
    { $sort: { _id: 1 } },
  ];
  const statusPipeline: PipelineStage[] = [
    { $match: { customerId: id } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ];
  const [statsRows, recentOrders, spendingRows, statusRows] = await Promise.all(
    [
      Order.aggregate<CustomerStats>(statsPipeline),
      Order.aggregate<RecentOrder>(recentPipeline),
      Order.aggregate<SpendingRow>(spendingPipeline),
      Order.aggregate<StatusRow>(statusPipeline),
    ],
  );
  const spendingByMonth = new Map(
    spendingRows.map(({ _id, spent }) => [_id, spent]),
  );
  return {
    stats: statsRows[0] ?? emptyStats,
    recentOrders,
    spendingByMonth: months.map((month) => ({
      month,
      spent: spendingByMonth.get(month) ?? 0,
    })),
    ordersByStatus: statusRows.map(({ _id, count }) => ({
      status: _id,
      count,
    })),
  };
}
