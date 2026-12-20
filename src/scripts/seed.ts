import bcrypt from "bcryptjs";
import { connectDatabase } from "../config/database.js";
import { Category } from "../models/category.js";
import { Product } from "../models/product.js";
import { Store } from "../models/store.js";
import { User } from "../models/user.js";
import { Order } from "../models/order.js";
import { Transaction } from "../models/transaction.js";
import { computeTotals } from "../lib/pricing.js";

const categories = [
  ["Vegetables", "vegetables"],
  ["Fruits", "fruits"],
  ["Dairy & Eggs", "dairy-eggs"],
  ["Meat & Fish", "meat-fish"],
  ["Bakery", "bakery"],
  ["Beverages", "beverages"],
  ["Snacks", "snacks"],
  ["Staples", "staples"],
  ["Spices", "spices"],
  ["Household", "household"],
] as const;

const demoPassword = {
  admin: "Admin123",
  manager: "Manager123",
  customer: "Customer123",
};
const stores = [
  {
    email: "manager.gulshan@greenbasket.demo",
    name: "Ayesha Rahman",
    store: "Gulshan Fresh Mart",
    address: "Gulshan 2, Dhaka",
  },
  {
    email: "manager.dhanmondi@greenbasket.demo",
    name: "Karim Hasan",
    store: "Dhanmondi Daily Bazaar",
    address: "Dhanmondi 27, Dhaka",
  },
  {
    email: "manager.uttara@greenbasket.demo",
    name: "Nusrat Jahan",
    store: "Uttara Harvest Shop",
    address: "Sector 7, Uttara, Dhaka",
  },
];

type Item = {
  name: string;
  category: string;
  price: number;
  unit: string;
  stock: number;
  discountPrice?: number;
  image: string;
};
const items: Item[] = [
  {
    name: "Miniket Rice",
    category: "Staples",
    price: 78,
    unit: "kg",
    stock: 80,
    discountPrice: 72,
    image: "photo-1586201375761-83865001e31c",
  },
  {
    name: "Chinigura Aromatic Rice",
    category: "Staples",
    price: 145,
    unit: "kg",
    stock: 34,
    image: "photo-1516684732162-798a0062be99",
  },
  {
    name: "Masoor Dal",
    category: "Staples",
    price: 135,
    unit: "kg",
    stock: 52,
    discountPrice: 125,
    image: "photo-1515543904379-3d757纟f6e63",
  },
  {
    name: "Moong Dal",
    category: "Staples",
    price: 170,
    unit: "kg",
    stock: 8,
    image: "photo-1515543904379-3d757f6e63",
  },
  {
    name: "Soybean Oil",
    category: "Staples",
    price: 175,
    unit: "litre",
    stock: 40,
    discountPrice: 165,
    image: "photo-1474979266404-7eaacbcd87c5",
  },
  {
    name: "Mustard Oil",
    category: "Staples",
    price: 260,
    unit: "litre",
    stock: 20,
    image: "photo-1474979266404-7eaacbcd87c5",
  },
  {
    name: "Farm Fresh Eggs",
    category: "Dairy & Eggs",
    price: 150,
    unit: "dozen",
    stock: 6,
    discountPrice: 140,
    image: "photo-1506976785307-8732e854ad03",
  },
  {
    name: "Rohu Fish",
    category: "Meat & Fish",
    price: 380,
    unit: "kg",
    stock: 12,
    image: "photo-1510130387422-82bed34b37e9",
  },
  {
    name: "Tilapia Fish",
    category: "Meat & Fish",
    price: 240,
    unit: "kg",
    stock: 0,
    image: "photo-1510130387422-82bed34b37e9",
  },
  {
    name: "Chicken Breast",
    category: "Meat & Fish",
    price: 320,
    unit: "kg",
    stock: 18,
    discountPrice: 299,
    image: "photo-1604503468506-a8da13d82791",
  },
  {
    name: "Potato",
    category: "Vegetables",
    price: 45,
    unit: "kg",
    stock: 65,
    image: "photo-1518977676601-b53f82aba655",
  },
  {
    name: "Onion",
    category: "Vegetables",
    price: 95,
    unit: "kg",
    stock: 25,
    discountPrice: 89,
    image: "photo-1508747703725-719777637510",
  },
  {
    name: "Tomato",
    category: "Vegetables",
    price: 70,
    unit: "kg",
    stock: 9,
    image: "photo-1546094096-0df4bcaaa337",
  },
  {
    name: "Green Chili",
    category: "Vegetables",
    price: 120,
    unit: "500g",
    stock: 7,
    image: "photo-1588252303782-cb80119abd6d",
  },
  {
    name: "Fresh Spinach",
    category: "Vegetables",
    price: 35,
    unit: "piece",
    stock: 16,
    image: "photo-1576045057995-568f588f82fb",
  },
  {
    name: "Lauki Bottle Gourd",
    category: "Vegetables",
    price: 55,
    unit: "piece",
    stock: 22,
    image: "photo-1518977676601-b53f82aba655",
  },
  {
    name: "Banana",
    category: "Fruits",
    price: 80,
    unit: "dozen",
    stock: 32,
    discountPrice: 72,
    image: "photo-1571771894821-ce9b6c11b08e",
  },
  {
    name: "Mango",
    category: "Fruits",
    price: 180,
    unit: "kg",
    stock: 5,
    image: "photo-1553279768-865429fa0078",
  },
  {
    name: "Papaya",
    category: "Fruits",
    price: 65,
    unit: "kg",
    stock: 14,
    image: "photo-1517282009859-f000ec3b26fe",
  },
  {
    name: "Fresh Milk",
    category: "Dairy & Eggs",
    price: 90,
    unit: "litre",
    stock: 20,
    discountPrice: 85,
    image: "photo-1550583724-b2692b85b150",
  },
  {
    name: "Plain Yogurt",
    category: "Dairy & Eggs",
    price: 110,
    unit: "500g",
    stock: 10,
    image: "photo-1488477181946-6428a0291777",
  },
  {
    name: "Turmeric Powder",
    category: "Spices",
    price: 95,
    unit: "500g",
    stock: 30,
    image: "photo-1615485500704-8e990f9900f2",
  },
  {
    name: "Ceylon Tea",
    category: "Beverages",
    price: 220,
    unit: "500g",
    stock: 26,
    discountPrice: 199,
    image: "photo-1544787219-7f47f3f4e1a5",
  },
  {
    name: "Butter Croissant",
    category: "Bakery",
    price: 75,
    unit: "piece",
    stock: 11,
    image: "photo-1555507036-ab1f4038808a",
  },
  {
    name: "Butter Cookies",
    category: "Snacks",
    price: 130,
    unit: "500g",
    stock: 19,
    image: "photo-1558961363-fa8fdf82db35",
  },
  {
    name: "Dishwashing Liquid",
    category: "Household",
    price: 120,
    unit: "piece",
    stock: 24,
    image: "photo-1585421514284-efb74c2b69ba",
  },
];

async function seed(): Promise<void> {
  await connectDatabase();
  const adminHash = await bcrypt.hash(demoPassword.admin, 12);
  await User.updateOne(
    { email: "admin@greenbasket.demo" },
    {
      $set: {
        name: "GreenBasket Admin",
        passwordHash: adminHash,
        role: "admin",
        status: "active",
      },
    },
    { upsert: true },
  );

  const categoryIds = new Map<string, string>();
  for (const [name, slug] of categories) {
    const category = await Category.findOneAndUpdate(
      { name },
      { $set: { slug } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    categoryIds.set(name, category.id);
  }

  const storeIds: string[] = [];
  for (const manager of stores) {
    const passwordHash = await bcrypt.hash(demoPassword.manager, 12);
    const user = await User.findOneAndUpdate(
      { email: manager.email },
      {
        $set: {
          name: manager.name,
          passwordHash,
          role: "manager",
          status: "active",
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const store = await Store.findOneAndUpdate(
      { managerId: user._id },
      { $set: { name: manager.store, address: manager.address } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    storeIds.push(store.id);
  }

  for (const [index, item] of items.entries()) {
    const storeId = storeIds[index % storeIds.length];
    const category = categoryIds.get(item.category);
    if (!category) throw new Error(`Missing category: ${item.category}`);
    if (item.discountPrice && item.discountPrice >= item.price) {
      throw new Error(
        `Bad seed data: ${item.name} discountPrice must be lower than price`,
      );
    }
    await Product.updateOne(
      { name: item.name, storeId },
      {
        $set: {
          name: item.name,
          description: `Fresh ${item.name.toLowerCase()}, selected for everyday Bangladeshi meals.`,
          image: `https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=900&q=80`,
          category,
          storeId,
          price: item.price,
          ...(item.discountPrice ? { discountPrice: item.discountPrice } : {}),
          unit: item.unit,
          stock: item.stock,
          isActive: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  const customerHash = await bcrypt.hash(demoPassword.customer, 12);
  const customer = await User.findOneAndUpdate(
    { email: "customer@greenbasket.demo" },
    {
      $set: {
        name: "Demo Customer",
        passwordHash: customerHash,
        role: "customer",
        status: "active",
        phone: "01700000000",
        address: "House 12, Road 5, Dhaka",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const products = await Product.find({ storeId: { $in: storeIds } })
    .sort({ name: 1 })
    .lean();
  const demos = [
    ["delivered", "cod"],
    ["delivered", "sslcommerz"],
    ["out_for_delivery", "cod"],
    ["out_for_delivery", "sslcommerz"],
    ["processing", "cod"],
    ["processing", "sslcommerz"],
    ["confirmed", "cod"],
    ["confirmed", "sslcommerz"],
    ["pending", "cod"],
    ["pending", "sslcommerz"],
    ["cancelled", "cod"],
    ["cancelled", "sslcommerz"],
    ["delivered", "cod"],
    ["delivered", "sslcommerz"],
    ["processing", "cod"],
    ["confirmed", "sslcommerz"],
    ["pending", "cod"],
    ["cancelled", "cod"],
  ] as const;
  const orderTime = (daysAgo: number): Date => {
    const now = new Date();
    const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    dhaka.setUTCDate(dhaka.getUTCDate() - daysAgo);
    dhaka.setUTCHours(3 + (daysAgo % 12), 15 + (daysAgo % 40), 0, 0);
    return new Date(dhaka.getTime() - 6 * 60 * 60 * 1000);
  };
  for (const [index, [status, method]] of demos.entries()) {
    const storeIndex = index % storeIds.length;
    const storeProducts = products.filter(
      (product) => String(product.storeId) === storeIds[storeIndex],
    );
    const selected = [
      storeProducts[index % storeProducts.length],
      storeProducts[(index + 5) % storeProducts.length],
    ].filter(
      (product, productIndex, list) =>
        product &&
        list.findIndex(
          (candidate) => String(candidate._id) === String(product._id),
        ) === productIndex,
    );
    if (selected.length === 0)
      throw new Error(`No seeded products for demo store ${storeIndex + 1}`);
    const snapshots = selected.map((product) => ({
      productId: product._id,
      name: product.name,
      image: product.image,
      unit: product.unit,
      price: product.price,
      ...(product.discountPrice == null
        ? {}
        : { discountPrice: product.discountPrice }),
      quantity: 1 + ((index + selected.indexOf(product)) % 3),
    }));
    const totals = computeTotals(snapshots);
    const tranId = `GB-DEMO-CHECKOUT-${String(index + 1).padStart(2, "0")}`;
    const orderNo = `GB-DEMO-ORDER-${String(index + 1).padStart(2, "0")}`;
    const paymentStatus =
      method === "sslcommerz" || (method === "cod" && status === "delivered")
        ? "paid"
        : "unpaid";
    const createdAt = orderTime(index % 14);
    const order = await Order.findOneAndUpdate(
      { orderNo },
      {
        $set: {
          customerId: customer._id,
          storeId: storeIds[storeIndex],
          tranId,
          items: snapshots,
          subtotal: totals.subtotal,
          discount: totals.discount,
          deliveryCharge: totals.deliveryCharge,
          total: totals.total,
          delivery: {
            name: "Demo Customer",
            phone: "01700000000",
            address: "House 12, Road 5, Dhaka",
          },
          paymentMethod: method,
          paymentStatus,
          status,
          createdAt,
          updatedAt: createdAt,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    await Transaction.findOneAndUpdate(
      { tranId },
      {
        $set: {
          customerId: customer._id,
          orderIds: [order._id],
          orderNos: [orderNo],
          amount: totals.total,
          method,
          status: paymentStatus,
          ...(paymentStatus === "paid"
            ? { paidAt: createdAt }
            : { paidAt: undefined }),
          createdAt,
          updatedAt: createdAt,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  console.info("GreenBasket seed completed.");
  console.info(
    `Demo credentials: admin@greenbasket.demo / ${demoPassword.admin}; manager emails / ${demoPassword.manager}; customer@greenbasket.demo / ${demoPassword.customer}`,
  );
}

seed()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      "GreenBasket seed failed:",
      error instanceof Error ? error.message : String(error),
    );
    process.exit(1);
  });
