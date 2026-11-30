import XLSX from "xlsx";
import type { NextFunction, Request, Response } from "express";
import { Product } from "../models/index.js";
import { is_duplicate_error, send_error } from "../middleware/error.js";
import { normalize_name } from "../utils/index.js";

const headers = ["Product name", "Cost per item"];
const valid_cost = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value * 100 <= Number.MAX_SAFE_INTEGER;
const send_workbook = (
  res: Response,
  rows: unknown[][],
  filename: string,
): void => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(rows),
    "Products",
  );
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  res
    .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    .attachment(filename)
    .send(buffer);
};

export function download_template(_req: Request, res: Response): void {
  send_workbook(res, [headers, ["", ""]], "Lant-Products-Template.xlsx");
}
export async function export_products(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const products = await Product.find().sort({ name_normalized: 1 }).lean();
    send_workbook(
      res,
      [
        headers,
        ...products.map((product) => [product.name, product.cost_cents / 100]),
      ],
      "Lant-Products.xlsx",
    );
  } catch (error) {
    next(error);
  }
}
export async function import_products(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) return send_error(res, 400, "An XLSX file is required");
    const workbook = XLSX.read(req.file.buffer, {
      type: "buffer",
      cellDates: false,
    });
    const sheet =
      workbook.Sheets.Products ?? workbook.Sheets[workbook.SheetNames[0]!];
    if (!sheet) return send_error(res, 400, "The workbook has no worksheet");
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
    });
    if (
      rows.length === 0 ||
      rows[0]!.map(String).slice(0, 2).join("|") !== headers.join("|")
    )
      return send_error(
        res,
        400,
        "Use the Product name and Cost per item headings",
      );
    if (rows.length - 1 > 10_000)
      return send_error(
        res,
        400,
        "The workbook cannot contain more than 10,000 rows",
      );
    let imported = 0;
    let skipped = 0;
    for (const [index, row] of rows.slice(1).entries()) {
      const name = String(row[0] ?? "").trim();
      const cost = Number(row[1]);
      if (!name && !String(row[1] ?? "").trim()) continue;
      if (!name || name.length > 100 || !valid_cost(cost))
        return send_error(res, 400, `Invalid product row ${index + 2}`);
      try {
        await Product.create({
          name,
          name_normalized: normalize_name(name),
          cost_cents: Math.round(cost * 100),
        });
        imported++;
      } catch (error) {
        if (is_duplicate_error(error)) skipped++;
        else throw error;
      }
    }
    res.json({ imported, skipped });
  } catch (error) {
    next(error);
  }
}
