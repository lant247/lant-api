import { AdminUser } from "../src/models/index.js";
import { argument, password_hash, required_argument, with_database } from "./admin_common.js";

await with_database(async () => {
  const id = required_argument("id");
  const email = argument("email")?.trim().toLowerCase();
  const password = argument("password");
  if (!email && !password) throw new Error("Provide --email, --password, or both");
  const update: { email?: string; password_hash?: string } = {};
  if (email) update.email = email;
  if (password) update.password_hash = await password_hash(password);
  const admin = await AdminUser.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!admin) throw new Error("Admin account not found");
  console.log(`Admin account updated: ${admin._id.toString()}`);
});
