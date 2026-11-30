import type { NextFunction, Request, Response } from "express";
import { Receipt, Shipment } from "../models/index.js";
import { get_delivery_status } from "../utils/index.js";
import { send_error } from "../middleware/error.js";

export async function track_receipt(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const receipt = await Receipt.findOne({
      code_normalized: String(req.params.code).toUpperCase(),
    }).lean();
    if (!receipt) return send_error(res, 404, "Receipt not found");
    const shipment = receipt.shipment_id
      ? await Shipment.findById(receipt.shipment_id).lean()
      : null;
    res.json({
      code: receipt.code,
      created_at: receipt.created_at,
      customer_note: receipt.customer_note,
      total_cents: receipt.total_cents,
      paid_cents: receipt.paid_cents,
      items: receipt.items,
      shipment: shipment
        ? {
            ...shipment,
            ...get_delivery_status(shipment.delivery_status ?? "departing_china"),
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
}
