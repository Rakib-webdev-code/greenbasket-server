import mongoose from "mongoose";
import { z } from "zod";
import { ApiError } from "../middleware/error-handler.js";
import { Category } from "../models/category.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import type { CategoryDocument } from "../models/category.js";
import type { ProductDocument } from "../models/product.js";
import type { StoreDocument } from "../models/store.js";
import type { WithId } from "../lib/types.js";

export const storeInput = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    address: z.string().trim().max(500).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();
const productFields = {
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(4000),
  image: z.string().url().max(2048),
  category: z.string().refine(mongoose.isValidObjectId, "Invalid category id"),
  price: z.number().positive().max(100000000),
  discountPrice: z.number().nonnegative().max(100000000).nullable().optional(),
  unit: z.string().trim().min(1).max(40),
  stock: z.number().int().nonnegative().max(10000000),
};
export const createProductInput = z
  .object(productFields)
  .strict()
  .superRefine((value, ctx) => {
    if (value.discountPrice != null && value.discountPrice >= value.price)
      ctx.addIssue({
        code: "custom",
        path: ["discountPrice"],
        message: "Discount price must be lower than price",
      });
  });
export const updateProductInput = z.object(productFields).partial().strict();
export const productQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    availability: z.enum(["in_stock", "low_stock", "out_of_stock"]).optional(),
  })
  .strict();

type ProductWithCategory = WithId<
  Omit<ProductDocument, "category" | "storeId">
> & { category: WithId<CategoryDocument>; storeId: mongoose.Types.ObjectId };

async function managerStore(managerId: string) {
  const store = await Store.findOne({
    managerId,
  }).lean<WithId<StoreDocument> | null>();
  if (!store) throw new ApiError(404, "Store not found");
  return store;
}
function availability(stock: number) {
  return stock === 0 ? "out_of_stock" : stock <= 10 ? "low_stock" : "in_stock";
}
function withAvailability<T extends { stock: number }>(product: T) {
  return { ...product, availability: availability(product.stock) };
}

export async function getManagerStore(managerId: string) {
  return managerStore(managerId);
}
export async function updateManagerStore(
  managerId: string,
  input: z.infer<typeof storeInput>,
) {
  const store = await Store.findOneAndUpdate(
    { managerId },
    { $set: input },
    { new: true, runValidators: true },
  ).lean<WithId<StoreDocument> | null>();
  if (!store) throw new ApiError(404, "Store not found");
  return store;
}
export async function listManagerProducts(
  managerId: string,
  input: z.infer<typeof productQuery>,
) {
  const store = await managerStore(managerId);
  const match: Record<string, unknown> = { storeId: store._id };
  if (input.q)
    match.name = {
      $regex: input.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  if (input.availability === "out_of_stock") match.stock = 0;
  if (input.availability === "low_stock") match.stock = { $gt: 0, $lte: 10 };
  if (input.availability === "in_stock") match.stock = { $gt: 10 };
  const products = await Product.find(match)
    .populate<{ category: WithId<CategoryDocument> }>("category", "name slug")
    .sort({ createdAt: -1 })
    .lean<ProductWithCategory[]>();
  return products.map((product: ProductWithCategory) =>
    withAvailability(product),
  );
}
export async function createManagerProduct(
  managerId: string,
  input: z.infer<typeof createProductInput>,
) {
  const store = await managerStore(managerId);
  if (!(await Category.exists({ _id: input.category })))
    throw new ApiError(400, "Category not found");
  const { category, ...fields } = input;
  const product = await Product.create({
    ...fields,
    ...(input.discountPrice == null
      ? {}
      : { discountPrice: input.discountPrice }),
    category,
    storeId: store._id,
  });
  const saved = await Product.findById(product._id)
    .populate<{ category: WithId<CategoryDocument> }>("category", "name slug")
    .lean<ProductWithCategory | null>();
  if (!saved) throw new ApiError(500, "Created product could not be loaded");
  return withAvailability(saved);
}
async function ownProduct(managerId: string, id: string) {
  if (!mongoose.isValidObjectId(id))
    throw new ApiError(400, "Invalid product id");
  const store = await managerStore(managerId);
  const product = await Product.findOne({ _id: id, storeId: store._id });
  if (!product) throw new ApiError(404, "Product not found");
  return product;
}
export async function updateManagerProduct(
  managerId: string,
  id: string,
  input: z.infer<typeof updateProductInput>,
) {
  const product = await ownProduct(managerId, id);
  const price = input.price ?? product.price;
  const discountPrice =
    input.discountPrice === undefined
      ? product.discountPrice
      : input.discountPrice;
  if (discountPrice != null && discountPrice >= price)
    throw new ApiError(400, "Discount price must be lower than price");
  if (input.category && !(await Category.exists({ _id: input.category })))
    throw new ApiError(400, "Category not found");
  const updates = { ...input };
  delete updates.discountPrice;
  const update =
    input.discountPrice === null
      ? { $set: updates, $unset: { discountPrice: 1 } }
      : {
          $set: {
            ...updates,
            ...(input.discountPrice === undefined
              ? {}
              : { discountPrice: input.discountPrice }),
          },
        };
  const saved = await Product.findOneAndUpdate(
    { _id: product._id, storeId: product.storeId },
    update,
    { new: true, runValidators: true },
  )
    .populate<{ category: WithId<CategoryDocument> }>("category", "name slug")
    .lean<ProductWithCategory | null>();
  if (!saved) throw new ApiError(404, "Product not found");
  return withAvailability(saved);
}
export async function deleteManagerProduct(managerId: string, id: string) {
  const product = await ownProduct(managerId, id);
  await Product.deleteOne({ _id: product._id, storeId: product.storeId });
}
