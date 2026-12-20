import mongoose from "mongoose";
import { computeTotals, roundMoney } from "../lib/pricing.js";
import { ApiError } from "../middleware/error-handler.js";
import { Cart } from "../models/cart.js";
import { Product } from "../models/product.js";
import type { ProductDocument } from "../models/product.js";
import type { StoreDocument } from "../models/store.js";
import type { WithId } from "../lib/types.js";

type ProductWithStore = WithId<Omit<ProductDocument, "storeId">> & {
  storeId: WithId<Pick<StoreDocument, "name">>;
};

async function cartFor(userId: string) {
  let cart = await Cart.findOne({ userId });
  if (!cart) cart = await Cart.create({ userId, items: [] });
  return cart;
}
export async function getCustomerCart(userId: string) {
  const cart = await cartFor(userId);
  const ids = cart.items.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: ids }, isActive: true })
    .populate<{ storeId: WithId<Pick<StoreDocument, "name">> }>(
      "storeId",
      "name",
    )
    .lean<ProductWithStore[]>();
  const byId = new Map(
    products.map((product: ProductWithStore) => [
      product._id.toString(),
      product,
    ]),
  );
  const liveItems = cart.items.flatMap((item: (typeof cart.items)[number]) => {
    const product = byId.get(item.productId.toString());
    return product
      ? [{ productId: item.productId, quantity: item.quantity, product }]
      : [];
  });
  if (liveItems.length !== cart.items.length) {
    cart.items = liveItems.map(({ productId, quantity }) => ({
      productId,
      quantity,
    })) as typeof cart.items;
    await cart.save();
  }
  const items = liveItems.map(
    ({
      productId,
      quantity,
      product,
    }: {
      productId: mongoose.Types.ObjectId;
      quantity: number;
      product: ProductWithStore;
    }) => {
      const store = product.storeId;
      const unitPrice = product.discountPrice ?? product.price;
      return {
        product: {
          id: product._id,
          name: product.name,
          image: product.image,
          unit: product.unit,
          price: product.price,
          discountPrice: product.discountPrice,
          stock: product.stock,
          store: { id: store._id, name: store.name },
        },
        quantity,
        lineTotal: roundMoney(unitPrice * quantity),
      };
    },
  );
  return {
    items,
    ...computeTotals(
      liveItems.map(
        ({
          product,
          quantity,
        }: {
          product: ProductWithStore;
          quantity: number;
        }) => ({
          price: product.price,
          discountPrice: product.discountPrice,
          quantity,
        }),
      ),
    ),
  };
}
export async function addCartItem(
  userId: string,
  productId: string,
  quantity: number,
) {
  if (!mongoose.isValidObjectId(productId))
    throw new ApiError(400, "Invalid product id");
  const product = await Product.findOne({
    _id: productId,
    isActive: true,
  }).select("stock");
  if (!product) throw new ApiError(404, "Product not found or unavailable");
  if (product.stock < 1)
    throw new ApiError(400, "This product is out of stock");
  const cart = await cartFor(userId);
  const existing = cart.items.find(
    (item: (typeof cart.items)[number]) =>
      item.productId.toString() === productId,
  );
  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  if (nextQuantity > product.stock)
    throw new ApiError(400, `Only ${product.stock} available in stock`);
  if (existing) existing.quantity = nextQuantity;
  else
    cart.items.push({
      productId: new mongoose.Types.ObjectId(productId),
      quantity,
    });
  await cart.save();
  return getCustomerCart(userId);
}
export async function setCartItem(
  userId: string,
  productId: string,
  quantity: number,
) {
  if (!mongoose.isValidObjectId(productId))
    throw new ApiError(400, "Invalid product id");
  const product = await Product.findOne({
    _id: productId,
    isActive: true,
  }).select("stock");
  if (!product) throw new ApiError(404, "Product not found or unavailable");
  if (product.stock < 1)
    throw new ApiError(400, "This product is out of stock");
  if (quantity > product.stock)
    throw new ApiError(400, `Only ${product.stock} available in stock`);
  const cart = await cartFor(userId);
  const item = cart.items.find(
    (entry: (typeof cart.items)[number]) =>
      entry.productId.toString() === productId,
  );
  if (!item) throw new ApiError(404, "Cart item not found");
  item.quantity = quantity;
  await cart.save();
  return getCustomerCart(userId);
}
export async function removeCartItem(userId: string, productId: string) {
  if (!mongoose.isValidObjectId(productId))
    throw new ApiError(400, "Invalid product id");
  const cart = await cartFor(userId);
  cart.items = cart.items.filter(
    (item: (typeof cart.items)[number]) =>
      item.productId.toString() !== productId,
  ) as typeof cart.items;
  await cart.save();
  return getCustomerCart(userId);
}
export async function clearCustomerCart(userId: string) {
  const cart = await cartFor(userId);
  cart.items.splice(0, cart.items.length);
  await cart.save();
  return getCustomerCart(userId);
}
