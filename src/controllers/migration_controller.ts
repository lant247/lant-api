import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import {
  Product,
  Receipt,
  Shipment,
  type ReceiptItem,
} from "../models/index.js";
import { send_error } from "../middleware/error.js";
import {
  add_calendar_months,
  compute_deletable_after,
  migrate_legacy_code,
  normalize_name,
} from "../utils/index.js";

const valid_money = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const duplicate = (error: unknown): boolean =>
  Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === 11000,
  );

export async function migrate_legacy(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const session = await mongoose.startSession();
  try {
    const body = req.body as Record<string, unknown>;
    if (
      !Array.isArray(body.products) ||
      !Array.isArray(body.receipts) ||
      !Array.isArray(body.shipments)
    )
      return send_error(
        res,
        400,
        "products, receipts, and shipments arrays are required",
      );
    const summary = {
      products: { inserted: 0, skipped: 0 },
      receipts: { inserted: 0, skipped: 0 },
      shipments: { inserted: 0, skipped: 0 },
    };
    const shipment_ids = new Map<string, mongoose.Types.ObjectId>();

    await session.withTransaction(async () => {
      for (const raw of body.products as unknown[]) {
        const item = raw as Record<string, unknown>;
        const name = typeof item.name === "string" ? item.name.trim() : "";
        const cost_cents = item.cost_cents ?? Number(item.costCents) * 100;
        if (!name || !valid_money(cost_cents))
          throw new Error("Invalid legacy product");
        try {
          await Product.create(
            [{ name, name_normalized: normalize_name(name), cost_cents }],
            { session },
          );
          summary.products.inserted++;
        } catch (error) {
          if (duplicate(error)) summary.products.skipped++;
          else throw error;
        }
      }

      for (const raw of body.shipments as unknown[]) {
        const item = raw as Record<string, unknown>;
        const legacy_id = String(item.id ?? "");
        const month_key = String(item.month_key ?? item.month ?? "");
        const started_at = new Date(String(item.started_at ?? item.startedAt));
        if (
          !legacy_id ||
          !/^\d{4}-\d{2}$/.test(month_key) ||
          Number.isNaN(started_at.getTime())
        )
          throw new Error("Invalid legacy shipment");
        try {
          const created = (
            await Shipment.create(
              [
                {
                  legacy_id,
                  batch_key: legacy_id,
                  month_key,
                  started_at,
                  estimated_arrival: item.estimated_arrival
                    ? new Date(String(item.estimated_arrival))
                    : add_calendar_months(started_at, 2),
                },
              ],
              { session },
            )
          )[0]!;
          shipment_ids.set(legacy_id, created._id);
          summary.shipments.inserted++;
        } catch (error) {
          if (!duplicate(error)) throw error;
          const existing = await Shipment.findOne({ legacy_id }).session(
            session,
          );
          if (existing) shipment_ids.set(legacy_id, existing._id);
          summary.shipments.skipped++;
        }
      }

      for (const raw of body.receipts as unknown[]) {
        const item = raw as Record<string, unknown>;
        const code = migrate_legacy_code(String(item.code));
        if (await Receipt.exists({ code_normalized: code }).session(session)) {
          summary.receipts.skipped++;
          continue;
        }
        const source_items = Array.isArray(item.items)
          ? (item.items as Record<string, unknown>[])
          : [];
        const items: ReceiptItem[] = source_items.map((source) => ({
          product_id:
            typeof source.product_id === "string" &&
            mongoose.isValidObjectId(source.product_id)
              ? new mongoose.Types.ObjectId(source.product_id)
              : null,
          product_name: String(
            source.product_name ?? source.name ?? "Legacy item",
          ),
          price_cents: Number(source.price_cents ?? source.priceCents),
          quantity: Number(source.quantity),
        }));
        const created_at = new Date(String(item.created_at ?? item.createdAt));
        const shipment_id =
          typeof item.shipment_id === "string"
            ? (shipment_ids.get(item.shipment_id) ?? null)
            : null;
        await Receipt.create(
          [
            {
              code,
              code_normalized: code,
              customer_note: String(item.customer_note ?? item.customer ?? ""),
              total_cents: Number(item.total_cents ?? item.totalCents),
              paid_cents: Number(item.paid_cents ?? item.paidCents),
              shipment_id,
              kept: Boolean(item.kept),
              deletable_after: item.deletable_after
                ? new Date(String(item.deletable_after))
                : compute_deletable_after(created_at),
              created_at,
              items,
            },
          ],
          { session },
        );
        summary.receipts.inserted++;
      }
    });
    res.json(summary);
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}
