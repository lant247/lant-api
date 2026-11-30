import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import { Product, Receipt, type ReceiptItem } from "../models/index.js";
import { is_duplicate_error, send_error } from "../middleware/error.js";
import {
  compute_deletable_after,
  generate_receipt_code,
} from "../utils/index.js";

const valid_money = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
export async function create_receipt(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const session = await mongoose.startSession();
  try {
    const raw_items = req.body?.items;
    const paid_cents = req.body?.paid_cents;
    if (
      !Array.isArray(raw_items) ||
      raw_items.length < 1 ||
      !valid_money(paid_cents)
    )
      return send_error(
        res,
        422,
        "A receipt needs items and a valid paid_cents value",
      );
    const requested_items = raw_items.map(
      (raw: Record<string, unknown>) => ({
        product_id: typeof raw.product_id === "string" && mongoose.isValidObjectId(raw.product_id) ? new mongoose.Types.ObjectId(raw.product_id) : null,
        quantity: raw.quantity as number,
      }),
    );
    if (requested_items.some((item) => !item.product_id)) return send_error(res, 422, "Every receipt item must reference a valid product");
    const products = await Product.find({ _id: { $in: requested_items.map((item) => item.product_id) } }).lean();
    const product_map = new Map(products.map((product) => [String(product._id), product]));
    const items: ReceiptItem[] = requested_items.map((item) => { const product = product_map.get(String(item.product_id)); return { product_id: item.product_id, product_name: product?.name ?? "", price_cents: product?.cost_cents ?? -1, quantity: item.quantity }; });
    const total_cents = items.reduce(
      (sum, item) => sum + item.price_cents * item.quantity,
      0,
    );
    if (
      items.some(
        (item) =>
          !item.product_name ||
          !valid_money(item.price_cents) ||
          !Number.isSafeInteger(item.quantity) ||
          item.quantity < 1,
      ) ||
      !Number.isSafeInteger(total_cents)
    )
      return send_error(res, 422, "Invalid receipt items or total");
    let result: unknown;
    await session.withTransaction(async () => {
      const created_at = new Date();
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const code = generate_receipt_code(created_at);
          const receipt = (
            await Receipt.create(
              [
                {
                  code,
                  code_normalized: code,
                  customer_note:
                    typeof req.body.customer_note === "string"
                      ? req.body.customer_note.trim()
                      : undefined,
                  total_cents,
                  paid_cents,
                  shipment_id: null,
                  delivery_status: "pending",
                  kept: false,
                  deletable_after: compute_deletable_after(created_at),
                  items,
                },
              ],
              { session },
            )
          )[0]!;
          result = receipt.toObject();
          break;
        } catch (error) {
          if (!is_duplicate_error(error) || attempt === 2) throw error;
        }
      }
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}
export async function list_receipts(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await Receipt.find().sort({ created_at: -1 }).lean());
  } catch (error) {
    next(error);
  }
}
export async function delete_receipt(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const receipt = await Receipt.findOne({
      code_normalized: String(req.params.code).toUpperCase(),
    });
    if (!receipt) return send_error(res, 404, "Receipt not found");
    if (receipt.kept || new Date() < receipt.deletable_after)
      return send_error(res, 403, "Receipt is protected from deletion");
    await receipt.deleteOne();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}
export async function keep_receipt(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const receipt = await Receipt.findOneAndUpdate(
      { code_normalized: String(req.params.code).toUpperCase() },
      { $set: { kept: true } },
      { new: true },
    );
    if (!receipt) return send_error(res, 404, "Receipt not found");
    res.json(receipt);
  } catch (error) {
    next(error);
  }
}
