import { AdminSession, Product, Receipt, Shipment } from "../src/models/index.js";
import { argument, with_database } from "./admin_common.js";

if (argument("confirm") !== "CLEAN_LANT_DATA") {
  throw new Error("This operation is destructive. Re-run with --confirm CLEAN_LANT_DATA");
}

await with_database(async () => {
  const [products, receipts, shipments, sessions] = await Promise.all([
    Product.deleteMany({}),
    Receipt.deleteMany({}),
    Shipment.deleteMany({}),
    AdminSession.deleteMany({}),
  ]);

  console.log(
    `Database cleaned. Removed ${products.deletedCount} products, ${receipts.deletedCount} receipts, ${shipments.deletedCount} shipments, and ${sessions.deletedCount} admin sessions. Admin accounts were preserved.`,
  );
});
