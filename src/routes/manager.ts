import { Router } from "express";
import {
  createProductController,
  deleteProductController,
  getStoreController,
  managerProductsController,
  managerOrdersController,
  managerOverviewController,
  patchManagerOrderStatusController,
  patchProductController,
  patchStoreController,
} from "../controllers/manager.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";

const managerRouter = Router();
managerRouter.use(verifyAuth, requireRole("manager"));
managerRouter.get("/store", getStoreController);
managerRouter.patch("/store", patchStoreController);
managerRouter.get("/products", managerProductsController);
managerRouter.post("/products", createProductController);
managerRouter.patch("/products/:id", patchProductController);
managerRouter.delete("/products/:id", deleteProductController);
managerRouter.get("/orders", managerOrdersController);
managerRouter.patch("/orders/:id/status", patchManagerOrderStatusController);
managerRouter.get("/overview", managerOverviewController);
export { managerRouter };
