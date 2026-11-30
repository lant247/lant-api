import mongoose, { Schema } from "mongoose";

export interface ProductDocument extends mongoose.Document { name: string; name_normalized: string; cost_cents: number; created_at: Date; updated_at: Date; }
export interface AdminUserDocument extends mongoose.Document { email: string; password_hash: string; created_at: Date; updated_at: Date; }
export interface AdminSessionDocument extends mongoose.Document { token_hash: string; admin_user_id: mongoose.Types.ObjectId; last_active: Date; expires_at: Date; created_at: Date; }
export interface ReceiptItem { _id?: mongoose.Types.ObjectId; product_id: mongoose.Types.ObjectId | null; product_name: string; price_cents: number; quantity: number; }
export const delivery_status_values = ["pending", "departing_china", "in_ghana", "ready_for_delivery", "delivered"] as const;
export type DeliveryStatus = (typeof delivery_status_values)[number];
export interface ReceiptDocument extends mongoose.Document { code: string; code_normalized: string; customer_note?: string; total_cents: number; paid_cents: number; shipment_id: mongoose.Types.ObjectId | null; delivery_status: DeliveryStatus; kept: boolean; deletable_after: Date; items: ReceiptItem[]; created_at: Date; updated_at: Date; }
export interface ShipmentDocument extends mongoose.Document { batch_key: string; month_key?: string; legacy_id?: string; delivery_status: DeliveryStatus; started_at: Date; estimated_arrival: Date; created_at: Date; updated_at: Date; }

const timestamps = { createdAt: "created_at", updatedAt: "updated_at" } as const;
const product_schema = new Schema<ProductDocument>({ name: { type: String, required: true, trim: true, maxlength: 100 }, name_normalized: { type: String, required: true }, cost_cents: { type: Number, required: true, min: 0 } }, { timestamps });
product_schema.index({ name_normalized: 1 }, { unique: true });
const admin_user_schema = new Schema<AdminUserDocument>({ email: { type: String, required: true, unique: true, lowercase: true, trim: true }, password_hash: { type: String, required: true } }, { timestamps });
const admin_session_schema = new Schema<AdminSessionDocument>({ token_hash: { type: String, required: true, unique: true }, admin_user_id: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true }, last_active: { type: Date, required: true }, expires_at: { type: Date, required: true }, created_at: { type: Date, required: true, default: Date.now } }, { versionKey: false });
admin_session_schema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
const receipt_item_schema = new Schema<ReceiptItem>({ product_id: { type: Schema.Types.ObjectId, ref: "Product", default: null }, product_name: { type: String, required: true, trim: true, maxlength: 100 }, price_cents: { type: Number, required: true, min: 0 }, quantity: { type: Number, required: true, min: 1 } }, { _id: true, versionKey: false });
const receipt_schema = new Schema<ReceiptDocument>({ code: { type: String, required: true, uppercase: true }, code_normalized: { type: String, required: true, uppercase: true }, customer_note: { type: String, maxlength: 100 }, total_cents: { type: Number, required: true, min: 0 }, paid_cents: { type: Number, required: true, min: 0 }, shipment_id: { type: Schema.Types.ObjectId, ref: "Shipment", default: null }, delivery_status: { type: String, enum: delivery_status_values, required: true, default: "pending" }, kept: { type: Boolean, required: true, default: false }, deletable_after: { type: Date, required: true }, items: { type: [receipt_item_schema], required: true, validate: [(items: ReceiptItem[]) => items.length > 0, "At least one item is required"] } }, { timestamps });
receipt_schema.index({ code_normalized: 1 }, { unique: true }); receipt_schema.index({ shipment_id: 1 }); receipt_schema.index({ created_at: -1 });
const shipment_schema = new Schema<ShipmentDocument>({ batch_key: { type: String, required: true, unique: true }, month_key: { type: String, match: /^\d{4}-\d{2}$/ }, legacy_id: { type: String, sparse: true, unique: true }, delivery_status: { type: String, enum: delivery_status_values, required: true, default: "departing_china" }, started_at: { type: Date, required: true }, estimated_arrival: { type: Date, required: true } }, { timestamps });
shipment_schema.index({ month_key: 1 });

export const Product = mongoose.model<ProductDocument>("Product", product_schema);
export const AdminUser = mongoose.model<AdminUserDocument>("AdminUser", admin_user_schema);
export const AdminSession = mongoose.model<AdminSessionDocument>("AdminSession", admin_session_schema);
export const Receipt = mongoose.model<ReceiptDocument>("Receipt", receipt_schema);
export const Shipment = mongoose.model<ShipmentDocument>("Shipment", shipment_schema);
