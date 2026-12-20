import { Router } from "express";
import {
  cancelCustomerOrderController,
  customerOrderController,
  customerOrdersController,
} from "../controllers/orders.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";
const ordersRouter = Router();
ordersRouter.use(verifyAuth, requireRole("customer"));
ordersRouter.get("/my", customerOrdersController);
ordersRouter.get("/:id", customerOrderController);
ordersRouter.patch("/:id/cancel", cancelCustomerOrderController);
export { ordersRouter };
