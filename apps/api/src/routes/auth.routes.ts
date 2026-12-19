import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';

export const authRouter = Router();

authRouter.post('/signup', auth.signup);
authRouter.post('/login', auth.login);
authRouter.post('/logout', authenticate, auth.logout);
authRouter.get('/me', authenticate, auth.me);
