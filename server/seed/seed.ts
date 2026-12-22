import argon2 from "argon2";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.js";
import { pool } from "../src/db/pool.js";

const H = 3600_000;
const D = 24 * H;

const users = [
  { email: "manager@gmail.com", name: "Quản lý", role: "manager" },
  { email: "tech-a@gmail.com", name: "Nguyễn Văn A - Đội Cơ điện", role: "technician" },
  { email: "tech-b@gmail.com", name: "Trần Văn B - Đội Tự động hóa", role: "technician" },
];

const assets = [
  ["TB-001", "Máy bơm nước chính", "Khu A - Tầng hầm kỹ thuật"],
  ["TB-002", "Máy nén khí trung tâm", "Khu B - Phòng phụ trợ 02"],
  ["TB-003", "Tủ điện phân phối B2", "Khu C - Trạm biến áp ngoài trời"],
  ["TB-004", "Quạt thông gió xưởng 1", "Khu D - Mái xưởng sản xuất 1"],
  ["TB-005", "Băng tải phân loại hàng", "Khu E - Kho logistics thành phẩm"],
  ["TB-006", "Máy phát điện dự phòng 250kVA", "Khu F - Nhà đặt máy phát độc lập"],
  ["TB-007", "Tháp giải nhiệt trung tâm", "Khu A - Sân thượng kỹ thuật"],
  ["TB-008", "Máy biến áp phân phối 1600kVA", "Khu C - Trạm biến áp ngoài trời"],
  ["TB-009", "Cầu trục 5 tấn xưởng 2", "Khu D - Xưởng sản xuất 2"],
  ["TB-010", "Bơm chữa cháy dự phòng", "Khu E - Trạm bơm PCCC"],
];

type S = "assigned" | "in_progress" | "submitted" | "approved";
// [mã phiếu, thiết bị, người nhận, hạn (ms so với lúc seed), trạng thái, [người làm, trạng thái đến, ms so với lúc seed][]]
const M = "manager", A = "tech-a@gmail.com", B = "tech-b@gmail.com";
const inspections: [string, string, string, number, S, [string, S, number][]][] = [
  ["P001", "TB-001", A, 2 * D, "assigned", []],
  ["P002", "TB-002", A, 3 * H, "in_progress", [[A, "in_progress", -2 * H]]],
  ["P003", "TB-003", B, -2 * H, "assigned", []],
  ["P004", "TB-004", A, -1 * H, "submitted", [[A, "in_progress", -D], [A, "submitted", -2 * H]]],
  ["P005", "TB-005", B, -2 * D, "approved", [[B, "in_progress", -3 * D], [B, "submitted", -2 * D - H], [M, "approved", -2 * D + H / 2]]],
  ["P006", "TB-006", A, 9 * H, "in_progress", [[A, "in_progress", -H]]],
];
const createdAt: Record<string, number> = { P001: -4 * H, P002: -D, P003: -2 * D, P004: -2 * D, P005: -4 * D, P006: -D };
const rev: Record<S, number> = { assigned: 1, in_progress: 2, submitted: 3, approved: 4 };

export async function seed(password = config.seedPassword): Promise<void> {
  if (!password) throw new Error("Thiếu SEED_PASSWORD");
  const hash = await argon2.hash(password);
  const now = Date.now();
  const at = (ms: number) => new Date(now + ms);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const u of users) {
      await client.query(
        "INSERT INTO users (email, display_name, password_hash, role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING",
        [u.email, u.name, hash, u.role],
      );
    }
    for (const [code, name, location] of assets) {
      await client.query("INSERT INTO assets (code, name, location) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING", [code, name, location]);
    }
    const idOf = async (sql: string, v: string) => (await client.query(sql, [v])).rows[0].id as string;
    const uid = (email: string) => idOf("SELECT id FROM users WHERE email = $1", email === M ? "manager@gmail.com" : email);
    const managerId = await uid(M);
    for (const [code, asset, assignee, due, status, evs] of inspections) {
      const r = await client.query(
        `INSERT INTO inspections (code, asset_id, assigned_to, created_by, status, due_at, revision, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (code) DO NOTHING RETURNING id`,
        [code, await idOf("SELECT id FROM assets WHERE code = $1", asset), await uid(assignee), managerId, status, at(due), rev[status], at(createdAt[code])],
      );
      if (r.rowCount === 0) continue; // đã seed: không nhân đôi event
      const id = r.rows[0].id;
      let from: string | null = null;
      for (const [actor, to, t] of [[M, "assigned" as S, createdAt[code]] as [string, S, number], ...evs]) {
        await client.query(
          "INSERT INTO inspection_events (inspection_id, actor_id, from_status, to_status, created_at) VALUES ($1,$2,$3,$4,$5)",
          [id, await uid(actor), from, to, at(t)],
        );
        from = to;
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seed()
    .then(() => console.log("Seed xong"))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
