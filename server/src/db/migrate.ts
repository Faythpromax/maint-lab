import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const dir = fileURLToPath(new URL("../../migrations/", import.meta.url));

export async function migrate(): Promise<string[]> {
  const applied: string[] = [];
  await pool.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const name of files) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Khóa tư vấn để hai tiến trình migrate không chạy trùng
      await client.query("SELECT pg_advisory_xact_lock(1400)");
      const done = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]);
      if (done.rowCount === 0) {
        await client.query(readFileSync(dir + name, "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        applied.push(name);
      }
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return applied;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  migrate()
    .then((a) => console.log(a.length ? `Đã áp dụng: ${a.join(", ")}` : "Không có migration mới"))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
