import { Router } from 'express';
import { forgotPasswordController, googleLoginController, loginController, logoutController, meController, registerController, resetPasswordController } from '../controllers/auth.js';
import { verifyAuth } from '../middleware/auth.js';
import { passwordResetRateLimit } from '../middleware/rate-limit.js';

const authRouter = Router();
authRouter.post('/register', registerController);
authRouter.post('/login', loginController);
authRouter.post('/google', googleLoginController);
authRouter.post('/forgot-password', passwordResetRateLimit, forgotPasswordController);
authRouter.post('/reset-password', passwordResetRateLimit, resetPasswordController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', verifyAuth, meController);

export { authRouter };
