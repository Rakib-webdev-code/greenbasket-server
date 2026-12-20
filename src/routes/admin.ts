import { Router } from "express";
import {
  adminManagerStatusController,
  adminManagersController,
  adminOverviewController,
  adminTransactionsController,
} from "../controllers/admin.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";
const adminRouter = Router();
adminRouter.use(verifyAuth, requireRole("admin"));
adminRouter.get("/overview", adminOverviewController);
adminRouter.get("/managers", adminManagersController);
adminRouter.patch("/managers/:id/status", adminManagerStatusController);
adminRouter.get("/transactions", adminTransactionsController);
export { adminRouter };
