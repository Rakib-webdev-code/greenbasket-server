import type { PipelineStage } from "mongoose";
import { lastDhakaDays } from "../lib/reporting-dates.js";
import { Order } from "../models/order.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import { User } from "../models/user.js";

type UserCounts = { totalCustomers: number; totalManagers: number };
type CountResult = { count: number };
type OrderStats = {
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalRevenue: number;
};
type RevenueRow = { _id: string; revenue: number };
type StatusRow = { _id: string; count: number };
const emptyUserCounts: UserCounts = { totalCustomers: 0, totalManagers: 0 };
const emptyOrderStats: OrderStats = {
  totalOrders: 0,
  pendingOrders: 0,
  deliveredOrders: 0,
  totalRevenue: 0,
};

export async function adminOverview() {
  const { dates, start } = lastDhakaDays(14);
  const userCountsPipeline: PipelineStage[] = [
    { $match: { role: { $in: ["customer", "manager"] } } },
    {
      $group: {
        _id: null,
        totalCustomers: {
          $sum: { $cond: [{ $eq: ["$role", "customer"] }, 1, 0] },
        },
        totalManagers: {
          $sum: { $cond: [{ $eq: ["$role", "manager"] }, 1, 0] },
        },
      },
    },
    { $project: { _id: 0 } },
  ];
  const orderStatsPipeline: PipelineStage[] = [
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] },
        },
        totalRevenue: {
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
  const revenuePipeline: PipelineStage[] = [
    {
      $match: {
        createdAt: { $gte: start },
        paymentStatus: "paid",
        status: { $ne: "cancelled" },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$createdAt",
            timezone: "Asia/Dhaka",
          },
        },
        revenue: { $sum: "$total" },
      },
    },
    { $sort: { _id: 1 } },
  ];
  const statusPipeline: PipelineStage[] = [
    { $group: { _id: "$status", count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ];
  const [
    userCounts,
    storeCounts,
    productCounts,
    orderStats,
    revenueRows,
    statusRows,
  ] = await Promise.all([
    User.aggregate<UserCounts>(userCountsPipeline),
    Store.aggregate<CountResult>([{ $count: "count" }]),
    Product.aggregate<CountResult>([{ $count: "count" }]),
    Order.aggregate<OrderStats>(orderStatsPipeline),
    Order.aggregate<RevenueRow>(revenuePipeline),
    Order.aggregate<StatusRow>(statusPipeline),
  ]);
  const revenueByDate = new Map(
    revenueRows.map(({ _id, revenue }) => [_id, revenue]),
  );
  return {
    stats: {
      ...(userCounts[0] ?? emptyUserCounts),
      totalStores: storeCounts[0]?.count ?? 0,
      totalProducts: productCounts[0]?.count ?? 0,
      ...(orderStats[0] ?? emptyOrderStats),
    },
    revenueByDay: dates.map((date) => ({
      date,
      revenue: revenueByDate.get(date) ?? 0,
    })),
    ordersByStatus: statusRows.map(({ _id, count }) => ({
      status: _id,
      count,
    })),
  };
}
