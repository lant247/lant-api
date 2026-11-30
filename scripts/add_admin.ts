import { AdminUser } from "../src/models/index.js";
import { password_hash, required_argument, with_database } from "./admin_common.js";

await with_database(async () => {
  const email = required_argument("email").toLowerCase();
  const password = required_argument("password");
  const admin = await AdminUser.create({ email, password_hash: await password_hash(password) });
  console.log(`Admin account created: ${admin._id.toString()}`);
});
