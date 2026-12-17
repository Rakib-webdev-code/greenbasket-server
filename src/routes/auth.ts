import { Router } from 'express';
import { loginController, logoutController, meController, registerController } from '../controllers/auth.js';

const authRouter = Router();
authRouter.post('/register', registerController);
authRouter.post('/login', loginController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', meController);

export { authRouter };
