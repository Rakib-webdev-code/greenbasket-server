import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { z } from "zod";
import { ApiError } from "../middleware/error-handler.js";
import { Category } from "../models/category.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import type { CategoryDocument } from "../models/category.js";
import type { StoreDocument } from "../models/store.js";
import type { WithId } from "../lib/types.js";

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.string().max(80).optional(),
    store: z.string().optional(),
    minPrice: z.coerce.number().min(0).max(100000000).optional(),
    maxPrice: z.coerce.number().min(0).max(100000000).optional(),
    inStock: z.enum(["true", "false"]).optional(),
    sort: z
      .enum(["newest", "price_asc", "price_desc", "discount"])
      .default("newest"),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
  })
  .strict()
  .refine(
    (input) =>
      input.minPrice === undefined ||
      input.maxPrice === undefined ||
      input.minPrice <= input.maxPrice,
    {
      path: ["maxPrice"],
      message: "maxPrice must be greater than or equal to minPrice",
    },
  );
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const derivedStages: PipelineStage[] = [
  {
    $addFields: {
      effectivePrice: { $ifNull: ["$discountPrice", "$price"] },
      savings: {
        $subtract: ["$price", { $ifNull: ["$discountPrice", "$price"] }],
      },
    },
  },
  {
    $addFields: {
      availability: {
        $switch: {
          branches: [
            { case: { $eq: ["$stock", 0] }, then: "out_of_stock" },
            { case: { $lte: ["$stock", 10] }, then: "low_stock" },
          ],
          default: "in_stock",
        },
      },
      discountPercent: {
        $cond: [
          { $gt: ["$savings", 0] },
          {
            $round: [
              { $multiply: [{ $divide: ["$savings", "$price"] }, 100] },
              0,
            ],
          },
          0,
        ],
      },
    },
  },
];
const populateStages: PipelineStage[] = [
  {
    $lookup: {
      from: "categories",
      localField: "category",
      foreignField: "_id",
      as: "category",
    },
  },
  { $unwind: "$category" },
  {
    $lookup: {
      from: "stores",
      localField: "storeId",
      foreignField: "_id",
      as: "store",
    },
  },
  { $unwind: "$store" },
  {
    $project: {
      name: 1,
      description: 1,
      image: 1,
      price: 1,
      discountPrice: 1,
      unit: 1,
      stock: 1,
      isActive: 1,
      createdAt: 1,
      effectivePrice: 1,
      availability: 1,
      discountPercent: 1,
      category: {
        id: "$category._id",
        name: "$category.name",
        slug: "$category.slug",
      },
      store: { id: "$store._id", name: "$store.name" },
    },
  },
];

export async function listCategories() {
  return Category.find().sort({ name: 1 }).lean<WithId<CategoryDocument>[]>();
}
export async function listStores() {
  return Store.find()
    .select("_id name address")
    .sort({ name: 1 })
    .lean<WithId<Pick<StoreDocument, "name" | "address">>[]>();
}

function validObjectId(value: string | undefined): boolean {
  return !value || mongoose.isValidObjectId(value);
}

export async function listProducts(input: z.infer<typeof productQuerySchema>) {
  if (
    !validObjectId(input.store) ||
    (input.category &&
      mongoose.isValidObjectId(input.category) === false &&
      !/^[a-z0-9-]+$/.test(input.category))
  )
    throw new ApiError(400, "Invalid category or store filter");
  const match: Record<string, unknown> = { isActive: true };
  if (input.q) match.name = { $regex: escapeRegex(input.q), $options: "i" };
  if (input.store) match.storeId = new mongoose.Types.ObjectId(input.store);
  if (input.category) {
    const category = mongoose.isValidObjectId(input.category)
      ? await Category.findById(input.category)
          .select("_id")
          .lean<{ _id: mongoose.Types.ObjectId }>()
      : await Category.findOne({ slug: input.category })
          .select("_id")
          .lean<{ _id: mongoose.Types.ObjectId }>();
    if (!category)
      return {
        items: [],
        meta: { total: 0, page: input.page, pages: 0, limit: input.limit },
      };
    match.category = category._id;
  }
  if (input.inStock === "true") match.stock = { $gt: 0 };
  const priceFilter: Record<string, number> = {};
  if (input.minPrice !== undefined) priceFilter.$gte = input.minPrice;
  if (input.maxPrice !== undefined) priceFilter.$lte = input.maxPrice;
  const sort: Record<string, 1 | -1> =
    input.sort === "price_asc"
      ? { effectivePrice: 1 }
      : input.sort === "price_desc"
        ? { effectivePrice: -1 }
        : input.sort === "discount"
          ? { savings: -1, createdAt: -1 }
          : { createdAt: -1 };
  const computed: PipelineStage[] = [
    ...derivedStages,
    ...(Object.keys(priceFilter).length
      ? [{ $match: { effectivePrice: priceFilter } } as PipelineStage]
      : []),
  ];
  const itemsPipeline: PipelineStage[] = [
    { $match: match },
    ...computed,
    { $sort: sort },
    { $skip: (input.page - 1) * input.limit },
    { $limit: input.limit },
    ...populateStages,
  ];
  const countPipeline: PipelineStage[] = [
    { $match: match },
    ...computed,
    { $count: "total" },
  ];
  type ProductListingRow = {
    _id: mongoose.Types.ObjectId;
    name: string;
    description: string;
    image: string;
    price: number;
    discountPrice?: number;
    unit: string;
    stock: number;
    isActive: boolean;
    createdAt: Date;
    effectivePrice: number;
    availability: "in_stock" | "low_stock" | "out_of_stock";
    discountPercent: number;
    category: { id: mongoose.Types.ObjectId; name: string; slug: string };
    store: { id: mongoose.Types.ObjectId; name: string };
  };
  const [items, count] = await Promise.all([
    Product.aggregate<ProductListingRow>(itemsPipeline),
    Product.aggregate<{ total: number }>(countPipeline),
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

type FeaturedProductRow = {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  image: string;
  price: number;
  discountPrice?: number;
  unit: string;
  stock: number;
  isActive: boolean;
  createdAt: Date;
  effectivePrice: number;
  availability: "in_stock" | "low_stock" | "out_of_stock";
  discountPercent: number;
  category: { id: mongoose.Types.ObjectId; name: string; slug: string };
  store: { id: mongoose.Types.ObjectId; name: string };
};
export async function featuredProducts() {
  return Product.aggregate<FeaturedProductRow>([
    { $match: { isActive: true, stock: { $gt: 0 } } },
    ...derivedStages,
    { $sort: { createdAt: -1 } },
    { $limit: 8 },
    ...populateStages,
  ]);
}
export async function offerProducts() {
  return Product.aggregate<FeaturedProductRow>([
    { $match: { isActive: true, discountPrice: { $exists: true, $gt: 0 } } },
    ...derivedStages,
    { $sort: { savings: -1 } },
    { $limit: 8 },
    ...populateStages,
  ]);
}
export async function productById(id: string) {
  if (!mongoose.isValidObjectId(id))
    throw new ApiError(404, "Product not found");
  const [product] = await Product.aggregate<FeaturedProductRow>([
    { $match: { _id: new mongoose.Types.ObjectId(id), isActive: true } },
    ...derivedStages,
    ...populateStages,
  ]);
  if (!product) throw new ApiError(404, "Product not found");
  return product;
}
