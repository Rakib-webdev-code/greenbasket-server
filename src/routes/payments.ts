import { Router } from "express";
import {
  paymentCancelController,
  paymentFailController,
  paymentIpnController,
  paymentStatusController,
  paymentSuccessController,
} from "../controllers/payments.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";
const paymentsRouter = Router();
paymentsRouter.post("/success", paymentSuccessController);
paymentsRouter.post("/fail", paymentFailController);
paymentsRouter.post("/cancel", paymentCancelController);
paymentsRouter.post("/ipn", paymentIpnController);
paymentsRouter.get(
  "/status/:tranId",
  verifyAuth,
  requireRole("customer"),
  paymentStatusController,
);
export { paymentsRouter };
