import { AdminUser } from "../src/models/index.js";
import { required_argument, with_database } from "./admin_common.js";

await with_database(async () => {
  const id = required_argument("id");
  const result = await AdminUser.deleteOne({ _id: id });
  if (!result.deletedCount) throw new Error("Admin account not found");
  console.log(`Admin account deleted: ${id}`);
});
