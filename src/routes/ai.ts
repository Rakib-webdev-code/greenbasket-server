import { Router } from 'express';
import { aiChatController } from '../controllers/ai.js';
import { verifyAuth } from '../middleware/auth.js';
import { aiChatRateLimit } from '../middleware/rate-limit.js';

const aiRouter = Router();
aiRouter.post('/chat', verifyAuth, aiChatRateLimit, aiChatController);

export { aiRouter };
