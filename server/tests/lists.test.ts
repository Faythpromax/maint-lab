// R05: trần 500 dòng và thứ tự của ba danh sách.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { assetId, bearers, resetDb } from "./db.js";

const app = createApp();
let as: Awaited<ReturnType<typeof bearers>>;

const reset = async () => {
  await resetDb();
  as = await bearers();
};
afterAll(() => pool.end());

const get = async (path: string, who: Record<string, string>) => {
  const r = await request(app).get(path).set(who);
  expect(r.status, path).toBe(200);
  return r.body as { id: string; code: string; email: string; status: string }[];
};
const seq = (prefix: string, suffix = "") => Array.from({ length: 500 }, (_, i) => `${prefix}${String(i + 1).padStart(4, "0")}${suffix}`);

// Mỗi phiếu mở một thiết bị A-nnnn (đứng trước TB-*), giao tech-a, hạn sớm hơn mọi phiếu seed
const openTickets = () => pool.query(`
  WITH a AS (
    INSERT INTO assets (code, name, location)
    SELECT 'A-' || lpad(n::text, 4, '0'), 'x', '' FROM generate_series(1, 500) n RETURNING id, code)
  INSERT INTO inspections (code, asset_id, assigned_to, created_by, status, due_at)
  SELECT 'L-' || right(a.code, 4), a.id, t.id, m.id, 'assigned', timestamptz '2000-01-01Z' + right(a.code, 4)::int * interval '1 second'
  FROM a, users t, users m WHERE t.email = 'tech-a@gmail.com' AND m.email = 'manager@gmail.com'`);

describe("trần 500 dòng", () => {
  beforeAll(async () => {
    await reset();
    await openTickets();
    await pool.query(`INSERT INTO users (email, display_name, password_hash, role)
      SELECT 'a-' || lpad(n::text, 4, '0') || '@x.test', 'x', 'x', 'technician' FROM generate_series(1, 500) n`);
  });

  it("R05: manager nhận đúng 500 dòng đầu của cả ba danh sách", async () => {
    expect((await get("/api/assets", as.manager)).map((x) => x.code)).toEqual(seq("A-"));
    expect((await get("/api/inspections", as.manager)).map((x) => x.code)).toEqual(seq("L-"));
    expect((await get("/api/technicians", as.manager)).map((x) => x.email)).toEqual(seq("a-", "@x.test"));
  });
  it("REQ-13, 72: lọc quyền trước khi cắt, technician vẫn thấy phiếu và thiết bị của mình", async () => {
    expect((await get("/api/inspections", as.techB)).map((x) => x.code)).toEqual(["P003", "P005"]);
    expect((await get("/api/assets", as.techB)).map((x) => x.code)).toEqual(["TB-003", "TB-005"]);
  });
  it("assetId lọc trước khi cắt: P005 nằm ngoài 500 dòng đầu vẫn trả về", async () => {
    const list = await get(`/api/inspections?assetId=${await assetId("TB-005")}`, as.manager);
    expect(list.map((x) => x.code)).toEqual(["P005"]);
  });
  it("assetId không mở quyền của technician", async () => {
    expect(await get(`/api/inspections?assetId=${await assetId("TB-002")}`, as.techB)).toEqual([]);
  });
  it.each(["abc", "", "a&assetId=b"])("assetId sai '%s' → 422", async (v) => {
    const r = await request(app).get(`/api/inspections?assetId=${v}`).set(as.manager);
    expect([r.status, r.body.code]).toEqual([422, "invalid_input"]);
  });
});

describe("thứ tự phiếu", () => {
  beforeAll(async () => {
    await reset();
    // id ngược thứ tự code để phân biệt "due_at, id" với "due_at, code"
    await pool.query(`
      WITH a AS (INSERT INTO assets (code, name, location) VALUES ('O-1','x',''), ('O-2','x','') RETURNING id, code)
      INSERT INTO inspections (id, code, asset_id, assigned_to, created_by, status, due_at)
      SELECT CASE a.code WHEN 'O-1' THEN 'ffffffff-ffff-4fff-8fff-ffffffffffff' ELSE '00000000-0000-4000-8000-000000000001' END::uuid,
        a.code, a.id, t.id, m.id, 'assigned', timestamptz '2000-01-01Z'
      FROM a, users t, users m WHERE t.email = 'tech-a@gmail.com' AND m.email = 'manager@gmail.com'`);
  });

  it("R05: chưa duyệt trước, approved sau; trong nhóm theo due_at rồi id", async () => {
    const list = await get("/api/inspections", as.manager);
    // P005 (approved) hạn sớm hơn các phiếu chưa duyệt P003, P004... mà vẫn đứng cuối
    expect(list.map((x) => x.code)).toEqual(["O-2", "O-1", "P003", "P004", "P002", "P006", "P001", "P005"]);
  });
  it("R05: 500 phiếu approved hạn sớm không đẩy phiếu chưa duyệt ra khỏi danh sách", async () => {
    await pool.query(`INSERT INTO inspections (code, asset_id, assigned_to, created_by, status, due_at)
      SELECT 'D-' || n, i.asset_id, i.assigned_to, i.created_by, 'approved', timestamptz '1990-01-01Z'
      FROM inspections i, generate_series(1, 500) n WHERE i.code = 'O-1'`);
    await pool.query("UPDATE inspections SET due_at = '2999-01-01Z' WHERE code = 'O-1'");
    const list = await get("/api/inspections", as.manager);
    expect(list).toHaveLength(500);
    expect(list.slice(0, 7).map((x) => x.code)).toEqual(["O-2", "P003", "P004", "P002", "P006", "P001", "O-1"]);
    expect(list.slice(7).every((x) => x.status === "approved")).toBe(true);
  });
});
