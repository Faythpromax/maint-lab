import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { bearers, count, resetDb, tokenFor } from "./db.js";

const app = createApp();
let as: Awaited<ReturnType<typeof bearers>>;

beforeAll(async () => {
  await resetDb();
  as = await bearers();
});
afterAll(() => pool.end());

const post = (who: Record<string, string>, body: object) => request(app).post("/api/assets").set(who).send(body);
const ID = "00000000-0000-0000-0000-000000000000";

describe("REQ-44: chưa đăng nhập", () => {
  const routes = [
    ["get", "/api/assets"], ["post", "/api/assets"], ["patch", `/api/assets/${ID}`], ["get", "/api/technicians"],
    ["get", "/api/inspections"], ["get", `/api/inspections/${ID}`], ["post", "/api/inspections"],
  ] as const;
  const cases: [string, Record<string, string>][] = [
    ["không token", {}],
    ["user không tồn tại", { Authorization: `Bearer ${tokenFor(ID)}` }],
    ["sub không phải UUID", { Authorization: `Bearer ${tokenFor("x")}` }],
  ];
  it.each(cases)("%s: cả 7 route 401", async (_name, header) => {
    for (const [method, path] of routes) {
      const r = await request(app)[method](path).set(header);
      expect([r.status, r.body.code], `${method} ${path}`).toEqual([401, "unauthorized"]);
    }
  });
  it("POST body hỏng mà chưa đăng nhập vẫn 401", async () => {
    for (const path of ["/api/assets", "/api/inspections"]) {
      const r = await request(app).post(path).set("Content-Type", "application/json").send("{x");
      expect(r.status, path).toBe(401);
    }
  });
});

describe("POST /api/assets", () => {
  it("REQ-01: manager tạo được, chuỗi được trim", async () => {
    const r = await post(as.manager, { code: "  TB-100 ", name: " Máy mới ", location: " Khu G " });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ id: expect.any(String), code: "TB-100", name: "Máy mới", location: "Khu G", active: true });
  });
  it("REQ-01: không có vị trí thì lưu ''", async () => {
    const r = await post(as.manager, { code: "TB-101", name: "Không vị trí" });
    expect(r.status).toBe(201);
    expect(r.body.location).toBe("");
  });
  it("REQ-05: technician 403, DB không đổi (cả khi body hỏng)", async () => {
    const before = await count("assets");
    for (const r of [
      await post(as.techA, { code: "TB-102", name: "x" }),
      await post(as.techA, { code: "" }),
      await request(app).post("/api/assets").set(as.techA).set("Content-Type", "application/json").send("{x"),
    ]) expect([r.status, r.body.code]).toEqual([403, "forbidden"]);
    expect(await count("assets")).toBe(before);
  });
  it("REQ-02: mã trùng không phân biệt hoa thường: 409", async () => {
    for (const code of ["TB-001", "tb-001", " Tb-001 "]) {
      const r = await post(as.manager, { code, name: "Trùng" });
      expect([r.status, r.body.code], code).toEqual([409, "duplicate"]);
    }
  });
  it("REQ-01: dữ liệu sai 422, không ghi gì", async () => {
    const before = await count("assets");
    const bad = [
      {}, { code: "A1" }, { name: "n" }, { code: "", name: "n" }, { code: "A1", name: "" },
      { code: "   ", name: "n" }, { code: "A1", name: "   " },
      { code: "c".repeat(51), name: "n" }, { code: "A1", name: "n".repeat(201) },
      { code: "A1", name: "n", location: "l".repeat(201) }, { code: "A1\u0000", name: "n" },
    ];
    for (const body of bad) {
      const r = await post(as.manager, body);
      expect([r.status, r.body.code], JSON.stringify(body).slice(0, 60)).toEqual([422, "invalid_input"]);
    }
    expect((await request(app).post("/api/assets").set(as.manager)).status).toBe(422);
    expect(await count("assets")).toBe(before);
  });
});

describe("PATCH /api/assets/:id", () => {
  const patch = (who: Record<string, string>, id: string, body: object) => request(app).patch(`/api/assets/${id}`).set(who).send(body);
  const stored = async (id: string) => (await pool.query("SELECT id, code, name, location, active FROM assets WHERE id = $1", [id])).rows[0];
  let id: string;
  beforeAll(async () => {
    id = (await post(as.manager, { code: "TB-200", name: "Cũ", location: "Khu cũ" })).body.id;
  });

  it("REQ-06: chỉ đổi trường được gửi, chuỗi được trim, location được rỗng", async () => {
    const base = { id, code: "TB-200", active: true };
    for (const [body, expected] of [
      [{ name: "  Mới " }, { name: "Mới", location: "Khu cũ" }],
      [{ location: " Khu mới " }, { name: "Mới", location: "Khu mới" }],
      [{ location: "" }, { name: "Mới", location: "" }],
      [{ name: "Cả hai", location: "Khu H" }, { name: "Cả hai", location: "Khu H" }],
    ]) {
      const r = await patch(as.manager, id, body);
      expect([r.status, r.body], JSON.stringify(body)).toEqual([200, { ...base, ...expected }]);
      expect(await stored(id)).toEqual({ ...base, ...expected });
    }
  });
  it("REQ-06: code, active gửi kèm bị bỏ qua", async () => {
    const before = await stored(id);
    const r = await patch(as.manager, id, { name: "Đổi tên", code: "TB-999", active: false });
    expect([r.status, r.body]).toEqual([200, { ...before, name: "Đổi tên" }]);
    expect(await stored(id)).toEqual({ ...before, name: "Đổi tên" });
  });
  it("REQ-06: body sai 422, không đổi", async () => {
    const before = await stored(id);
    const bad = [
      {}, { code: "TB-999" }, { name: "" }, { name: "   " }, { name: null }, { location: null },
      { name: "n".repeat(201) }, { location: "l".repeat(201) }, { name: "a\u0000" }, { location: "a\u0000" },
    ];
    for (const body of bad) {
      const r = await patch(as.manager, id, body);
      expect([r.status, r.body.code], JSON.stringify(body).slice(0, 60)).toEqual([422, "invalid_input"]);
    }
    expect(await stored(id)).toEqual(before);
  });
  it("REQ-05: technician 403, không đổi (cả khi JSON hỏng)", async () => {
    const before = await stored(id);
    for (const r of [
      await patch(as.techA, id, { name: "x" }),
      await request(app).patch(`/api/assets/${id}`).set(as.techA).set("Content-Type", "application/json").send("{x"),
    ]) expect([r.status, r.body.code]).toEqual([403, "forbidden"]);
    expect(await stored(id)).toEqual(before);
  });
  it("REQ-06: id không có 404", async () => {
    for (const bad of [ID, "TB-001", "%00"]) {
      const r = await patch(as.manager, bad, { name: "x" });
      expect([r.status, r.body.code], bad).toEqual([404, "not_found"]);
    }
  });
});

describe("GET /api/assets", () => {
  it("REQ-72: manager thấy tất cả, tech-a chỉ thiết bị trong phiếu của mình", async () => {
    const m = await request(app).get("/api/assets").set(as.manager);
    expect(m.status).toBe(200);
    expect(m.body).toHaveLength(await count("assets"));
    expect(Object.keys(m.body[0]).sort()).toEqual(["active", "code", "id", "location", "name"]);
    const a = await request(app).get("/api/assets").set(as.techA);
    expect(a.body.map((x: { code: string }) => x.code)).toEqual(["TB-001", "TB-002", "TB-004", "TB-006"]);
  });
});

describe("GET /api/technicians", () => {
  it("REQ-05: manager nhận đúng {id, name, email} của technician", async () => {
    const r = await request(app).get("/api/technicians").set(as.manager);
    expect(r.status).toBe(200);
    expect(r.body.map((u: { email: string }) => u.email)).toEqual(["tech-a@gmail.com", "tech-b@gmail.com"]);
    for (const u of r.body) expect(Object.keys(u).sort()).toEqual(["email", "id", "name"]);
  });
  it("technician 403", async () => {
    const r = await request(app).get("/api/technicians").set(as.techA);
    expect([r.status, r.body.code]).toEqual([403, "forbidden"]);
  });
});

describe("pool", () => {
  it("lỗi kết nối rảnh không làm sập tiến trình", () => {
    expect(() => pool.emit("error", new Error("mất kết nối"), undefined as never)).not.toThrow();
  });
});
