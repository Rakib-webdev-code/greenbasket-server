import { Router } from "express";
import {
  getMyProfileController,
  patchMyProfileController,
} from "../controllers/users.js";
import { verifyAuth } from "../middleware/auth.js";
const usersRouter = Router();
usersRouter.use(verifyAuth);
usersRouter.get("/me", getMyProfileController);
usersRouter.patch("/me", patchMyProfileController);
export { usersRouter };
