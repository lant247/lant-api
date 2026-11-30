import { Router } from "express";
import { require_admin } from "../middleware/auth.js";
import {
  create_product,
  delete_product,
  list_products,
} from "../controllers/product_controller.js";
import {
  create_receipt,
  delete_receipt,
  keep_receipt,
  list_receipts,
} from "../controllers/receipt_controller.js";
import { batch_shipment, list_shipments, mark_receipt_delivered, update_shipment_status } from "../controllers/shipment_controller.js";
import multer from "multer";
import { download_template, export_products, import_products } from "../controllers/spreadsheet_controller.js";
import { get_reports } from "../controllers/report_controller.js";
import { migrate_legacy } from "../controllers/migration_controller.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(require_admin);
router.get("/products", list_products);
router.post("/products", create_product);
router.delete("/products/:id", delete_product);
router.get("/products/template", download_template);
router.get("/products/export", export_products);
router.post("/products/import", upload.single("file"), import_products);
router.post("/receipts", create_receipt);
router.get("/receipts", list_receipts);
router.delete("/receipts/:code", delete_receipt);
router.patch("/receipts/:code/keep", keep_receipt);
router.patch("/receipts/:code/deliver", mark_receipt_delivered);
router.patch("/receipts/:code/unkeep", (_req, res) =>
  res.status(403).json({ error: "Kept status cannot be removed" }),
);
router.post("/shipments/batch", batch_shipment);
router.get("/shipments", list_shipments);
router.patch("/shipments/:id/status", update_shipment_status);
router.get("/reports", get_reports);
router.post("/migrate-legacy", migrate_legacy);

export default router;
