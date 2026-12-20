import { Router } from "express";
import { checkoutController } from "../controllers/checkout.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";
const checkoutRouter = Router();
checkoutRouter.use(verifyAuth, requireRole("customer"));
checkoutRouter.post("/", checkoutController);
export { checkoutRouter };
