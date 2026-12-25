// Dùng chung cho test: reset DB test và lấy token.
import jwt from "jsonwebtoken";
import { config } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../seed/seed.js";

export const PW = "mat-khau-test-1";

export async function resetDb(): Promise<void> {
  if (!process.env.VITEST) throw new Error("resetDb chỉ chạy trong vitest");
  // So URL chưa đủ (localhost và 127.0.0.1 cùng một DB): hỏi thẳng server
  const { rows } = await pool.query("SELECT current_database() AS db");
  if (!rows[0].db.endsWith("_test")) throw new Error(`Từ chối reset DB không kết thúc bằng _test: ${rows[0].db}`);
  await pool.query("DROP SCHEMA public CASCADE");
  await pool.query("CREATE SCHEMA public");
  await migrate();
  await seed(PW);
}

export const tokenFor = (sub: string) =>
  jwt.sign({}, config.jwtSecret, { algorithm: "HS256", subject: sub, issuer: config.jwtIssuer, audience: config.jwtAudience, expiresIn: "1h" });

export const userId = async (email: string): Promise<string> =>
  (await pool.query("SELECT id FROM users WHERE email = $1", [email])).rows[0].id;

export const assetId = async (code: string): Promise<string> =>
  (await pool.query("SELECT id FROM assets WHERE code = $1", [code])).rows[0].id;

export const count = async (table: string): Promise<number> =>
  Number((await pool.query(`SELECT count(*) FROM ${table}`)).rows[0].count);

// Header Authorization cho 3 tài khoản seed
export async function bearers() {
  const of = async (email: string) => ({ Authorization: `Bearer ${tokenFor(await userId(email))}` });
  return { manager: await of("manager@gmail.com"), techA: await of("tech-a@gmail.com"), techB: await of("tech-b@gmail.com") };
}
