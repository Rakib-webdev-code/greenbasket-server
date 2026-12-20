import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { ApiError } from "../middleware/error-handler.js";
import { lastDhakaDays } from "../lib/reporting-dates.js";
import { Order } from "../models/order.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";

type ProductStats = {
  totalProducts: number;
  availableProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
};
type OrderStats = {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalSales: number;
};
type SalesDay = { _id: string; sales: number; orders: number };
type StatusCount = { _id: string; count: number };
type TopProduct = {
  _id: string;
  name: string;
  quantity: number;
  revenue: number;
};
const emptyProductStats: ProductStats = {
  totalProducts: 0,
  availableProducts: 0,
  lowStockProducts: 0,
  outOfStockProducts: 0,
};
const emptyOrderStats: OrderStats = {
  totalOrders: 0,
  pendingOrders: 0,
  completedOrders: 0,
  totalSales: 0,
};

export async function managerOverview(managerId: string) {
  const store = await Store.findOne({
    managerId: new mongoose.Types.ObjectId(managerId),
  })
    .select("_id")
    .lean<{ _id: mongoose.Types.ObjectId } | null>();
  if (!store) throw new ApiError(404, "Store not found");
  const storeId = store._id;
  const { dates, start } = lastDhakaDays(7);
  const productPipeline: PipelineStage[] = [
    { $match: { storeId } },
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        availableProducts: { $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] } },
        lowStockProducts: {
          $sum: {
            $cond: [
              { $and: [{ $gte: ["$stock", 1] }, { $lte: ["$stock", 10] }] },
              1,
              0,
            ],
          },
        },
        outOfStockProducts: { $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] } },
      },
    },
    { $project: { _id: 0 } },
  ];
  const orderStatsPipeline: PipelineStage[] = [
    { $match: { storeId } },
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
        totalSales: {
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
  const salesPipeline: PipelineStage[] = [
    {
      $match: {
        storeId,
        createdAt: { $gte: start },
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
        sales: {
          $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$total", 0] },
        },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
  const statusPipeline: PipelineStage[] = [
    { $match: { storeId } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ];
  const topProductsPipeline: PipelineStage[] = [
    { $match: { storeId, status: { $ne: "cancelled" } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.productId",
        name: { $first: "$items.name" },
        quantity: { $sum: "$items.quantity" },
        revenue: {
          $sum: {
            $cond: [
              { $eq: ["$paymentStatus", "paid"] },
              {
                $multiply: [
                  { $ifNull: ["$items.discountPrice", "$items.price"] },
                  "$items.quantity",
                ],
              },
              0,
            ],
          },
        },
      },
    },
    { $sort: { quantity: -1, name: 1 } },
    { $limit: 5 },
  ];
  const [products, orders, salesRows, statusRows, topProducts] =
    await Promise.all([
      Product.aggregate<ProductStats>(productPipeline),
      Order.aggregate<OrderStats>(orderStatsPipeline),
      Order.aggregate<SalesDay>(salesPipeline),
      Order.aggregate<StatusCount>(statusPipeline),
      Order.aggregate<TopProduct>(topProductsPipeline),
    ]);
  const salesByDate = new Map(salesRows.map((row) => [row._id, row]));
  return {
    stats: {
      ...(products[0] ?? emptyProductStats),
      ...(orders[0] ?? emptyOrderStats),
    },
    salesByDay: dates.map((date) => ({
      date,
      sales: salesByDate.get(date)?.sales ?? 0,
      orders: salesByDate.get(date)?.orders ?? 0,
    })),
    ordersByStatus: statusRows.map(({ _id, count }) => ({
      status: _id,
      count,
    })),
    topProducts: topProducts.map(({ name, quantity, revenue }) => ({
      name,
      quantity,
      revenue,
    })),
  };
}
