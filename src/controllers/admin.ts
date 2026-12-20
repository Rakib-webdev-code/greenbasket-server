import type { RequestHandler } from "express";
import { sendSuccess } from "../lib/response.js";
import { adminOverview } from "../services/admin-overview.js";
import {
  adminTransactionQuery,
  listAdminManagers,
  listAdminTransactions,
  managerStatusInput,
  setManagerStatus,
} from "../services/admin.js";
import { z } from "zod";
export const adminOverviewController: RequestHandler = async (_req, res) =>
  sendSuccess(res, await adminOverview());
export const adminManagersController: RequestHandler = async (_req, res) =>
  sendSuccess(res, { items: await listAdminManagers() });
const idParams = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid manager id") })
  .strict();
export const adminManagerStatusController: RequestHandler = async (
  req,
  res,
) => {
  const { id } = idParams.parse(req.params);
  const { status } = managerStatusInput.parse(req.body);
  sendSuccess(res, { manager: await setManagerStatus(id, status) });
};
export const adminTransactionsController: RequestHandler = async (req, res) =>
  sendSuccess(
    res,
    await listAdminTransactions(adminTransactionQuery.parse(req.query)),
  );
