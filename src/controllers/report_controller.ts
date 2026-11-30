import type { NextFunction, Request, Response } from "express";
import { Receipt } from "../models/index.js";

export async function get_reports(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const [result] = await Receipt.aggregate([
      {
        $facet: {
          kpis: [
            {
              $group: {
                _id: null,
                total_receipts: { $sum: 1 },
                total_units_sold: { $sum: { $sum: "$items.quantity" } },
                total_sales_cents: { $sum: "$total_cents" },
              },
            },
          ],
          product_performance: [
            { $unwind: "$items" },
            {
              $group: {
                _id: "$items.product_name",
                units_sold: { $sum: "$items.quantity" },
                revenue_cents: {
                  $sum: {
                    $multiply: ["$items.price_cents", "$items.quantity"],
                  },
                },
                receipt_count: { $sum: 1 },
              },
            },
            {
              $project: {
                _id: 0,
                product_name: "$_id",
                units_sold: 1,
                revenue_cents: 1,
                receipt_count: 1,
              },
            },
            { $sort: { revenue_cents: -1 } },
          ],
          monthly_ledger: [
            {
              $project: {
                _id: 0,
                code: 1,
                created_at: 1,
                total_cents: 1,
                month_key: {
                  $dateToString: { format: "%Y-%m", date: "$created_at" },
                },
              },
            },
            { $sort: { created_at: -1 } },
          ],
        },
      },
    ]);
    res.json({
      kpis: result?.kpis[0] ?? {
        total_receipts: 0,
        total_units_sold: 0,
        total_sales_cents: 0,
      },
      product_performance: result?.product_performance ?? [],
      monthly_ledger: result?.monthly_ledger ?? [],
    });
  } catch (error) {
    next(error);
  }
}
