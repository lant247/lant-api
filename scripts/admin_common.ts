import "dotenv/config";
import bcrypt from "bcryptjs";
import connectMongo, { disconnectMongo } from "../src/db/index.js";

export function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
export function required_argument(name: string): string {
  const value = argument(name)?.trim();
  if (!value) throw new Error(`--${name} is required`);
  return value;
}
export async function with_database(
  action: () => Promise<void>,
): Promise<void> {
  await connectMongo();
  try {
    await action();
  } finally {
    await disconnectMongo();
  }
}
export async function password_hash(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}
