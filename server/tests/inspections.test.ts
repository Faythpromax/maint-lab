import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { assetId, bearers, count, resetDb, userId } from "./db.js";

const app = createApp();
let as: Awaited<ReturnType<typeof bearers>>;
let techA: string, managerId: string;

beforeAll(async () => {
  await resetDb();
  as = await bearers();
  techA = await userId("tech-a@gmail.com");
  managerId = await userId("manager@gmail.com");
});
afterAll(() => pool.end());

const future = () => new Date(Date.now() + 86_400_000).toISOString();
const post = (who: Record<string, string>, body: object) => request(app).post("/api/inspections").set(who).send(body);
const give = async (code: string, extra: object = {}) =>
  post(as.manager, { assetId: await assetId(code), assignedTo: techA, dueAt: future(), ...extra });
const list = async (who: Record<string, string>) => (await request(app).get("/api/inspections").set(who)).body;
const codes = (xs: { code: string }[]) => xs.map((x) => x.code).sort();
const get = (who: Record<string, string>, id: string) => request(app).get(`/api/inspections/${id}`).set(who);
const counts = async () => [await count("inspections"), await count("inspection_events")];

describe("GET /api/inspections", () => {
  it("REQ-11: manager thấy tất cả, technician chỉ phiếu của mình", async () => {
    expect(codes(await list(as.manager))).toEqual(["P001", "P002", "P003", "P004", "P005", "P006"]);
    expect(codes(await list(as.techA))).toEqual(["P001", "P002", "P004", "P006"]);
    expect(codes(await list(as.techB))).toEqual(["P003", "P005"]);
  });
  it("đúng shape, không lộ cột của users", async () => {
    const [i] = await list(as.manager);
    expect(Object.keys(i).sort()).toEqual(["approvedAt", "asset", "assignee", "code", "createdAt", "dueAt", "id", "note", "revision", "status", "submittedAt"]);
    expect(Object.keys(i.asset).sort()).toEqual(["code", "id", "location", "name"]);
    expect(Object.keys(i.assignee).sort()).toEqual(["email", "id", "name"]);
  });
});

describe("mốc nộp và duyệt", () => {
  it("submittedAt, approvedAt lấy từ event; chưa có thì null", async () => {
    const by = Object.fromEntries((await list(as.manager)).map((i: { code: string }) => [i.code, i]));
    const at = async (code: string, to: string) =>
      (await pool.query(
        "SELECT e.created_at FROM inspection_events e JOIN inspections i ON i.id = e.inspection_id WHERE i.code = $1 AND e.to_status = $2",
        [code, to],
      )).rows[0].created_at.toISOString();
    const iso = (v: string) => new Date(v).toISOString();
    expect([by.P001.submittedAt, by.P001.approvedAt]).toEqual([null, null]);
    expect([iso(by.P004.submittedAt), by.P004.approvedAt]).toEqual([await at("P004", "submitted"), null]);
    expect([iso(by.P005.submittedAt), iso(by.P005.approvedAt)]).toEqual([await at("P005", "submitted"), await at("P005", "approved")]);
  });
});

describe("GET /api/inspections/:id", () => {
  it("REQ-13: manager và người được giao xem được, event theo thời gian", async () => {
    const p005 = (await list(as.manager)).find((x: { code: string }) => x.code === "P005");
    for (const who of [as.manager, as.techB]) {
      const r = await get(who, p005.id);
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ code: "P005", asset: { code: "TB-005" }, assignee: { email: "tech-b@gmail.com" } });
      expect(r.body.events.map((e: { to: string }) => e.to)).toEqual(["assigned", "in_progress", "submitted", "approved"]);
      expect(r.body.events[0]).toMatchObject({ from: null, reason: null, actor: { email: "manager@gmail.com" } });
      expect(Object.keys(r.body.events[0]).sort()).toEqual(["actor", "createdAt", "from", "id", "reason", "to"]);
    }
  });
  it("REQ-13: phiếu người khác, id lạ, id sai định dạng đều 404 như nhau", async () => {
    const other = (await list(as.techB))[0].id;
    for (const id of [other, "00000000-0000-0000-0000-000000000000", "P001", "x' OR '1'='1", "\0"]) {
      const r = await get(as.techA, encodeURIComponent(id));
      expect(r.status, id).toBe(404);
      expect(r.body).toEqual({ code: "not_found", message: "Không tìm thấy", requestId: expect.any(String) });
    }
  });
});

describe("đầu vào lạ không gây 500", () => {
  it("đường dẫn mã hóa % sai: 404", async () => {
    const r = await get(as.manager, "%E0%A4%A");
    expect([r.status, r.body.code]).toEqual([404, "not_found"]);
  });
  it("body [] hoặc thiếu: 422 ghi rõ 'body'", async () => {
    for (const r of [await post(as.manager, []), await request(app).post("/api/inspections").set(as.manager)]) {
      expect([r.status, r.body.message]).toEqual([422, "Dữ liệu sai: body"]);
    }
  });
});

describe("POST /api/inspections", () => {
  it("REQ-07/08: giao phiếu: assigned, revision 1, mã kế tiếp, đúng 1 event", async () => {
    const events = await count("inspection_events");
    const dueAt = future();
    const r = await give("TB-005", { dueAt, note: "  Kiểm dầu " }); // REQ-81: TB-005 đã approved
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ code: "P007", status: "assigned", revision: 1, dueAt, note: "Kiểm dầu", assignee: { id: techA } });
    expect(r.body.events).toEqual([
      { id: expect.any(String), from: null, to: "assigned", reason: null, actor: expect.objectContaining({ id: managerId }), createdAt: expect.any(String) },
    ]);
    expect(await count("inspection_events")).toBe(events + 1);
    expect((await get(as.manager, r.body.id)).body).toEqual(r.body);
  });
  it("REQ-07: không có note thì ''; hạn kèm múi giờ được nhận", async () => {
    const local = new Date(Date.now() + 86_400_000 + 7 * 3_600_000).toISOString().replace("Z", "+07:00");
    const r = await give("TB-009", { dueAt: local });
    expect(r.status).toBe(201);
    expect(r.body.note).toBe("");
    expect(r.body.dueAt).toBe(new Date(local).toISOString());
  });
  it("hạn có offset ngoài ±15:59 được đổi sang UTC", async () => {
    await pool.query("INSERT INTO assets (code, name, location) VALUES ('TZ-1','tz','')");
    const r = await give("TZ-1", { dueAt: "2099-01-01T00:00:00+23:00" });
    expect(r.status).toBe(201);
    expect(r.body.dueAt).toBe("2098-12-31T01:00:00.000Z");
  });
  it("REQ-45: status, createdBy, revision, role trong body bị bỏ qua", async () => {
    const r = await give("TB-010", { status: "approved", createdBy: techA, revision: 99, role: "technician", code: "HACK" });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ status: "assigned", revision: 1 });
    expect(r.body.code).toMatch(/^P\d{3}$/);
    expect(r.body.events[0].actor.id).toBe(managerId);
  });
  it("REQ-05: technician 403, DB không đổi (cả khi body hỏng)", async () => {
    const before = await counts();
    for (const r of [
      await post(as.techA, { assetId: await assetId("TB-007"), assignedTo: techA, dueAt: future() }),
      await post(as.techA, { assetId: "x" }),
      await request(app).post("/api/inspections").set(as.techA).set("Content-Type", "application/json").send("{x"),
    ]) expect([r.status, r.body.code]).toEqual([403, "forbidden"]);
    expect(await counts()).toEqual(before);
  });
  it("REQ-68: người nhận, thiết bị, hạn, ID sai: 422, không ghi gì", async () => {
    await pool.query("INSERT INTO assets (code, name, location, active) VALUES ('TB-OFF', 'Ngưng dùng', '', false)");
    const before = await counts();
    const ok = { assetId: await assetId("TB-007"), assignedTo: techA, dueAt: future() };
    const bad: Record<string, object> = {
      "người nhận là manager": { ...ok, assignedTo: managerId },
      "người nhận không tồn tại": { ...ok, assignedTo: "11111111-1111-4111-8111-111111111111" },
      "thiết bị không có": { ...ok, assetId: "11111111-1111-4111-8111-111111111111" },
      "thiết bị active=false": { ...ok, assetId: await assetId("TB-OFF") },
      "hạn đã qua": { ...ok, dueAt: new Date(Date.now() - 1000).toISOString() },
      "hạn sai": { ...ok, dueAt: "mai" },
      "hạn vượt năm 9999 sau khi đổi UTC": { ...ok, dueAt: "9999-12-31T23:00:00-05:00" },
      "hạn không múi giờ": { ...ok, dueAt: "2099-01-01T10:00:00" },
      "thiếu hạn": { assetId: ok.assetId, assignedTo: techA },
      "assetId không UUID": { ...ok, assetId: "TB-007" },
      "assignedTo không UUID": { ...ok, assignedTo: "tech-a" },
      "note quá dài": { ...ok, note: "n".repeat(2001) },
      // 422 đứng trước 409: TB-001 đang có phiếu mở
      "hạn qua trên thiết bị bận": { ...ok, assetId: await assetId("TB-001"), dueAt: "2000-01-01T00:00:00Z" },
    };
    for (const [name, body] of Object.entries(bad)) {
      const r = await post(as.manager, body);
      expect([r.status, r.body.code], name).toEqual([422, "invalid_input"]);
    }
    expect(await counts()).toEqual(before);
  });
  it("REQ-46: ghi event lỗi thì không còn phiếu", async () => {
    await pool.query("CREATE FUNCTION fail_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'loi thu'; END $$");
    await pool.query("CREATE TRIGGER fail_event BEFORE INSERT ON inspection_events FOR EACH ROW EXECUTE FUNCTION fail_event()");
    try {
      await pool.query("INSERT INTO assets (code, name, location) VALUES ('TX-1', 'tx', '')");
      const before = await counts();
      expect((await give("TX-1")).status).toBe(500);
      expect(await counts()).toEqual(before);
    } finally {
      await pool.query("DROP TRIGGER fail_event ON inspection_events");
      await pool.query("DROP FUNCTION fail_event");
    }
  });
  it("REQ-81: giao tuần tự lên thiết bị đang có phiếu mở: 409", async () => {
    expect((await give("TB-007")).status).toBe(201);
    const before = await counts();
    const r = await give("TB-007");
    expect([r.status, r.body.code]).toEqual([409, "asset_has_open_inspection"]);
    expect(await counts()).toEqual(before);
  });
  it("REQ-81: giao đồng thời cùng thiết bị: đúng 1 phiếu", async () => {
    const [insp, ev] = await counts();
    const rs = await Promise.all([give("TB-008"), give("TB-008"), give("TB-008")]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await counts()).toEqual([insp + 1, ev + 1]);
  });
  it("giao đồng thời khác thiết bị: mã không đụng nhau", async () => {
    await pool.query("INSERT INTO assets (code, name, location) VALUES ('C-1','c',''), ('C-2','c',''), ('C-3','c','')");
    const rs = await Promise.all([give("C-1"), give("C-2"), give("C-3")]);
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(new Set(rs.map((r) => r.body.code)).size).toBe(3);
  });
});
