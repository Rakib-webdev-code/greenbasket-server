import { Router } from "express";
import {
  addCartController,
  clearCartController,
  getCartController,
  removeCartController,
  updateCartController,
} from "../controllers/cart.js";
import { requireRole, verifyAuth } from "../middleware/auth.js";

const cartRouter = Router();
cartRouter.use(verifyAuth, requireRole("customer"));
cartRouter.get("/", getCartController);
cartRouter.post("/items", addCartController);
cartRouter.patch("/items/:productId", updateCartController);
cartRouter.delete("/items/:productId", removeCartController);
cartRouter.delete("/", clearCartController);
export { cartRouter };
