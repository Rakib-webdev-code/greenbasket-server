import { Router } from "express";
import { customerOverviewController } from "../controllers/customer.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";
const customerRouter = Router();
customerRouter.use(verifyAuth, requireRole("customer"));
customerRouter.get("/overview", customerOverviewController);
export { customerRouter };
