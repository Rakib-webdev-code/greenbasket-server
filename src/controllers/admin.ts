import type { RequestHandler } from 'express';
import { sendSuccess } from '../lib/response.js';
import { adminOverview } from '../services/admin-overview.js';
export const adminOverviewController: RequestHandler = async (_req,res)=>sendSuccess(res,await adminOverview());
