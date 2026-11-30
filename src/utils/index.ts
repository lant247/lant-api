import { createHash, randomBytes } from "node:crypto";
import type { DeliveryStatus } from "../models/index.js";
export const SESSION_IDLE_MS = 7 * 24 * 60 * 60 * 1000;
export const normalize_name = (value: string): string =>
  value.trim().toLocaleLowerCase();
export const generate_receipt_code = (now = new Date()): string =>
  `LANT-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(6).toString("hex").toUpperCase()}`;
export function compute_deletable_after(created_at: Date): Date {
  const calendar_cutoff = new Date(created_at);
  calendar_cutoff.setMonth(calendar_cutoff.getMonth() + 3);
  const ninety_one_days_cutoff = new Date(
    created_at.getTime() + 91 * 24 * 60 * 60 * 1000,
  );
  return new Date(
    Math.max(calendar_cutoff.getTime(), ninety_one_days_cutoff.getTime()),
  );
}
export const delivery_progress: Record<DeliveryStatus, number> = { pending: 0, departing_china: 25, in_ghana: 70, ready_for_delivery: 90, delivered: 100 };
export const delivery_status_labels: Record<DeliveryStatus, string> = { pending: "Pending", departing_china: "Departing China", in_ghana: "In Ghana", ready_for_delivery: "Ready for delivery", delivered: "Delivered" };
export function get_delivery_status(status: DeliveryStatus | undefined) {
  const current_status = status ?? "pending";
  return { progress_percent: delivery_progress[current_status], status: delivery_status_labels[current_status], delivery_status: current_status };
}
export const hash_session_token = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
export function migrate_legacy_code(code: string): string {
  if (!code.startsWith("CVB-")) throw new Error("Invalid legacy receipt code");
  return `LANT-${code.slice(4)}`.toUpperCase();
}
export function add_calendar_months(value: Date, months: number): Date {
  const result = new Date(value);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  result.setDate(
    Math.min(
      day,
      new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate(),
    ),
  );
  return result;
}
