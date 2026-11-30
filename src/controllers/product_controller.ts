import type { NextFunction, Request, Response } from "express";
import { Product } from "../models/index.js";
import { is_duplicate_error, send_error } from "../middleware/error.js";
import { normalize_name } from "../utils/index.js";

const escape_regex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const valid_cost = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export async function list_products(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search =
      typeof req.query.search === "string"
        ? normalize_name(req.query.search)
        : "";
    const filter = search
      ? { name_normalized: { $regex: escape_regex(search) } }
      : {};
    res.json(await Product.find(filter).sort({ name_normalized: 1 }).lean());
  } catch (error) {
    next(error);
  }
}
export async function create_product(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const cost_cents = req.body?.cost_cents;
    if (!name || name.length > 100 || !valid_cost(cost_cents))
      return send_error(
        res,
        400,
        "name and non-negative integer cost_cents are required",
      );
    res
      .status(201)
      .json(
        await Product.create({
          name,
          name_normalized: normalize_name(name),
          cost_cents,
        }),
      );
  } catch (error) {
    if (is_duplicate_error(error))
      return send_error(res, 409, "Product name already exists");
    next(error);
  }
}
export async function delete_product(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await Product.deleteOne({ _id: String(req.params.id) });
    if (!result.deletedCount) return send_error(res, 404, "Product not found");
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}
