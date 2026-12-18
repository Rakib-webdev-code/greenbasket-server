import type { RequestHandler } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { featuredProducts, listCategories, listProducts, listStores, offerProducts, productById, productQuerySchema } from '../services/catalog.js';

export const categoriesController: RequestHandler = async (_req, res) => sendSuccess(res, { items: await listCategories() });
export const storesController: RequestHandler = async (_req, res) => sendSuccess(res, { items: await listStores() });
export const productsController: RequestHandler = async (req, res) => {
  const result = await listProducts(productQuerySchema.parse(req.query));
  sendSuccess(res, result, undefined);
};
export const featuredController: RequestHandler = async (_req, res) => sendSuccess(res, { items: await featuredProducts() });
export const offersController: RequestHandler = async (_req, res) => sendSuccess(res, { items: await offerProducts() });
export const productDetailsController: RequestHandler = async (req, res) => {
  const { id } = z.object({ id: z.string() }).parse(req.params);
  sendSuccess(res, { product: await productById(id) });
};
