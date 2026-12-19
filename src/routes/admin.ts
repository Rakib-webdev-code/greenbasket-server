import { Router } from 'express';
import { adminOverviewController } from '../controllers/admin.js';
import { requireRole,verifyAuth } from '../middleware/auth.js';
const adminRouter=Router();
adminRouter.use(verifyAuth,requireRole('admin'));
adminRouter.get('/overview',adminOverviewController);
export { adminRouter };
