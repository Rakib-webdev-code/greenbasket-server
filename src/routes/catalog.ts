import { Router } from "express";
import {
  categoriesController,
  featuredController,
  offersController,
  productDetailsController,
  productsController,
  storesController,
} from "../controllers/catalog.js";
import { verifyAuth } from "../middleware/auth.js";

const catalogRouter = Router();
catalogRouter.get("/categories", categoriesController);
catalogRouter.get("/stores", storesController);
catalogRouter.get("/products", productsController);
catalogRouter.get("/products/featured", featuredController);
catalogRouter.get("/products/offers", offersController);
catalogRouter.get("/products/:id", verifyAuth, productDetailsController);
export { catalogRouter };
