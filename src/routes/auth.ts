import { Router } from 'express';
import { googleLoginController, loginController, logoutController, meController, registerController } from '../controllers/auth.js';
import { verifyAuth } from '../middleware/auth.js';

const authRouter = Router();
authRouter.post('/register', registerController);
authRouter.post('/login', loginController);
authRouter.post('/google', googleLoginController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', verifyAuth, meController);

export { authRouter };
