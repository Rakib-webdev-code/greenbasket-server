import type { RequestHandler } from "express";
import { z } from "zod";
import { sendSuccess } from "../lib/response.js";
import {
  createProductInput,
  createManagerProduct,
  deleteManagerProduct,
  getManagerStore,
  listManagerProducts,
  productQuery,
  storeInput,
  updateManagerProduct,
  updateProductInput,
  updateManagerStore,
} from "../services/manager.js";
import {
  listManagerOrders,
  managerOrderQuery,
  managerOrderStatusInput,
  updateManagerOrderStatus,
} from "../services/orders.js";
import { managerOverview } from "../services/manager-overview.js";

const idParams = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id") })
  .strict();
const managerId = (request: Parameters<RequestHandler>[0]) => request.user!.id;
export const getStoreController: RequestHandler = async (req, res) =>
  sendSuccess(res, { store: await getManagerStore(managerId(req)) });
export const patchStoreController: RequestHandler = async (req, res) =>
  sendSuccess(res, {
    store: await updateManagerStore(managerId(req), storeInput.parse(req.body)),
  });
export const managerProductsController: RequestHandler = async (req, res) =>
  sendSuccess(res, {
    items: await listManagerProducts(
      managerId(req),
      productQuery.parse(req.query),
    ),
  });
export const createProductController: RequestHandler = async (req, res) =>
  sendSuccess(
    res,
    {
      product: await createManagerProduct(
        managerId(req),
        createProductInput.parse(req.body),
      ),
    },
    "Product created",
    201,
  );
export const patchProductController: RequestHandler = async (req, res) => {
  const { id } = idParams.parse(req.params);
  sendSuccess(res, {
    product: await updateManagerProduct(
      managerId(req),
      id,
      updateProductInput.parse(req.body),
    ),
  });
};
export const deleteProductController: RequestHandler = async (req, res) => {
  const { id } = idParams.parse(req.params);
  await deleteManagerProduct(managerId(req), id);
  sendSuccess(res, { deleted: true });
};
export const managerOrdersController: RequestHandler = async (req, res) =>
  sendSuccess(res, {
    items: await listManagerOrders(
      managerId(req),
      managerOrderQuery.parse(req.query).status,
    ),
  });
export const patchManagerOrderStatusController: RequestHandler = async (
  req,
  res,
) => {
  const { id } = idParams.parse(req.params);
  const { status } = managerOrderStatusInput.parse(req.body);
  sendSuccess(res, {
    order: await updateManagerOrderStatus(managerId(req), id, status),
  });
};
export const managerOverviewController: RequestHandler = async (req, res) =>
  sendSuccess(res, await managerOverview(managerId(req)));
