import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import * as helmetModule from "helmet";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { sendSuccess } from "./lib/response.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRateLimit } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { uploadRouter } from "./routes/uploads.js";
import { managerRouter } from "./routes/manager.js";
import { cartRouter } from "./routes/cart.js";
import { checkoutRouter } from "./routes/checkout.js";
import { ordersRouter } from "./routes/orders.js";
import { paymentsRouter } from "./routes/payments.js";
import { adminRouter } from "./routes/admin.js";
import { customerRouter } from "./routes/customer.js";
import { usersRouter } from "./routes/users.js";
import { aiRouter } from "./routes/ai.js";

type HelmetFactory = (options?: Record<string, unknown>) => RequestHandler;

// Vercel's TypeScript check can't see helmet's default export as callable.
// This works for both ESM and CommonJS builds without relying on its typings.
const helmetCandidate = helmetModule as unknown as HelmetFactory & {
  default?: HelmetFactory;
};
const helmet: HelmetFactory = helmetCandidate.default ?? helmetCandidate;

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());
app.use("/api", apiRateLimit);

app.get("/", (_request, response) => {
  sendSuccess(response, {
    name: "GreenBasket API",
    status: "ok",
    health: "/api/health",
  });
});

app.get("/api/health", (_request, response) => {
  sendSuccess(response, { status: "ok" });
});

// Serverless (Vercel): ensure the cached Mongo connection exists before any DB-backed route runs.
app.use("/api", async (_request, _response, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRouter);
app.use("/api", catalogRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/manager", managerRouter);
app.use("/api/cart", cartRouter);
app.use("/api/checkout", checkoutRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/customer", customerRouter);
app.use("/api/users", usersRouter);
app.use("/api/ai", aiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
export default app;
