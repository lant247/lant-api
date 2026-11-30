import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import { Receipt, Shipment, delivery_status_values, type DeliveryStatus } from "../models/index.js";
import { add_calendar_months } from "../utils/index.js";
import { is_duplicate_error, send_error } from "../middleware/error.js";

export async function batch_shipment(req: Request, res: Response, next: NextFunction): Promise<void> {
  const session = await mongoose.startSession();
  try {
    const receipt_ids: string[] = Array.isArray(req.body?.receipt_ids) ? [...new Set((req.body.receipt_ids as unknown[]).filter((id: unknown): id is string => typeof id === "string" && mongoose.isValidObjectId(id)))] : [];
    if (!receipt_ids.length) return send_error(res, 400, "Select at least one unbatched receipt");
    const started_at = new Date();
    const estimated_arrival = add_calendar_months(started_at, 2);
    const batch_key = new mongoose.Types.ObjectId().toString();
    let shipment: unknown;
    let updated_count = 0;
    await session.withTransaction(async () => {
      const object_ids = receipt_ids.map((id: string) => new mongoose.Types.ObjectId(id));
      const selected = await Receipt.find().where("_id").in(object_ids).where("shipment_id").equals(null).session(session).sort({ created_at: 1 }).exec();
      if (!selected.length) throw new Error("Selected receipts are already batched or do not exist");
      const month_key = selected[0]!.created_at.toISOString().slice(0, 7);
      const created = (await Shipment.create([{ batch_key, month_key, delivery_status: "departing_china", started_at, estimated_arrival }], { session }))[0]!;
      shipment = created.toObject();
      const result = await Receipt.updateMany({ _id: { $in: selected.map((receipt) => receipt._id) }, shipment_id: null }, { $set: { shipment_id: created._id, delivery_status: "departing_china" } }, { session });
      updated_count = result.modifiedCount;
    });
    res.status(201).json({ shipment, updated_count });
  } catch (error) {
    if (is_duplicate_error(error)) return send_error(res, 409, "Shipment batch already exists");
    if (error instanceof Error && error.message === "Selected receipts are already batched or do not exist") return send_error(res, 409, error.message);
    next(error);
  } finally { await session.endSession(); }
}

export async function list_shipments(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try { res.json(await Shipment.find().sort({ started_at: -1 }).lean()); } catch (error) { next(error); }
}

export async function update_shipment_status(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const delivery_status = req.body?.delivery_status;
    if (!delivery_status_values.includes(delivery_status)) return send_error(res, 422, "Invalid shipment delivery status");
    if (delivery_status === "pending" || delivery_status === "delivered") return send_error(res, 422, "A batch can only be moved to an active delivery status");
    const shipment = await Shipment.findByIdAndUpdate(req.params.id, { $set: { delivery_status } }, { new: true }).lean();
    if (!shipment) return send_error(res, 404, "Shipment not found");
    await Receipt.updateMany({ shipment_id: shipment._id, delivery_status: { $ne: "delivered" } }, { $set: { delivery_status } });
    res.json(shipment);
  } catch (error) { next(error); }
}

export async function mark_receipt_delivered(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const receipt = await Receipt.findOne({ code_normalized: String(req.params.code).toUpperCase(), shipment_id: { $ne: null } }).lean();
    if (!receipt || !receipt.shipment_id) return send_error(res, 404, "Batched receipt not found");
    const shipment = await Shipment.findById(receipt.shipment_id).lean();
    if (!shipment || shipment.delivery_status !== "ready_for_delivery") return send_error(res, 409, "Receipt can be marked delivered when the batch is ready for delivery");
    const updated = await Receipt.findByIdAndUpdate(receipt._id, { $set: { delivery_status: "delivered" } }, { new: true }).lean();
    res.json(updated);
  } catch (error) { next(error); }
}
