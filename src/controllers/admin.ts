import type { RequestHandler } from 'express';
import { sendSuccess } from '../lib/response.js';
import { adminOverview } from '../services/admin-overview.js';
import { adminTransactionQuery, listAdminManagers, listAdminTransactions, managerStatusInput, setManagerStatus } from '../services/admin.js';
import { z } from 'zod';
export const adminOverviewController: RequestHandler = async (_req,res)=>sendSuccess(res,await adminOverview());
export const adminManagersController: RequestHandler = async (_req,res)=>sendSuccess(res,{items:await listAdminManagers()});
const idParams=z.object({id:z.union([z.string(),z.array(z.string())]).transform(value=>Array.isArray(value)?value[0]:value).pipe(z.string().min(1))});
export const adminManagerStatusController: RequestHandler = async (req,res)=>{
  const {id}=idParams.parse(req.params);
  const {status}=managerStatusInput.parse(req.body);
  sendSuccess(res,{manager:await setManagerStatus(id,status)});
};
export const adminTransactionsController: RequestHandler = async (req,res)=>sendSuccess(res,await listAdminTransactions(adminTransactionQuery.parse(req.query)));
