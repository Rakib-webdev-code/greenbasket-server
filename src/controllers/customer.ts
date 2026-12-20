import type { RequestHandler } from "express";
import { sendSuccess } from "../lib/response.js";
import { customerOverview } from "../services/customer-overview.js";
export const customerOverviewController: RequestHandler = async (req, res) =>
  sendSuccess(res, await customerOverview(req.user!.id));
