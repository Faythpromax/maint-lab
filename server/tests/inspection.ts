// Dùng chung cho test lệnh ghi: tạo phiếu ở trạng thái tùy ý, đọc lại DB.
import { pool } from "../src/db/pool.js";
import { userId } from "./db.js";

let n = 0;
export async function make(status = "assigned", email = "tech-a@gmail.com"): Promise<string> {
  const code = `X-${++n}`;
  const asset = await pool.query("INSERT INTO assets (code, name, location) VALUES ($1,'x','') RETURNING id", [code]);
  const { rows } = await pool.query(
    "INSERT INTO inspections (code, asset_id, assigned_to, created_by, status, due_at) VALUES ($1,$2,$3,$4,$5,now() + interval '1 day') RETURNING id",
    [code, asset.rows[0].id, await userId(email), await userId("manager@gmail.com"), status],
  );
  return rows[0].id;
}

export const row = async (id: string) => (await pool.query("SELECT status, revision FROM inspections WHERE id = $1", [id])).rows[0];
export const events = async (id: string) =>
  (await pool.query("SELECT * FROM inspection_events WHERE inspection_id = $1", [id])).rows;

export async function failInsert<T>(table: string, run: () => Promise<T>): Promise<T> {
  await pool.query("CREATE FUNCTION fail_insert() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'loi thu'; END $$");
  await pool.query(`CREATE TRIGGER fail_insert BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION fail_insert()`);
  try {
    return await run();
  } finally {
    await pool.query(`DROP TRIGGER fail_insert ON ${table}`);
    await pool.query("DROP FUNCTION fail_insert");
  }
}
