import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { config } from "../src/config.js";
import { pool } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";
import { seed } from "../seed/seed.js";
import { PW, resetDb } from "./db.js";

const app = createApp();
const login = (email: string, password = PW) => request(app).post("/api/auth/login").send({ email, password });
const sign = (opts: jwt.SignOptions = {}, secret = config.jwtSecret, sub = "x") =>
  jwt.sign({}, secret, { algorithm: "HS256", subject: sub, issuer: config.jwtIssuer, audience: config.jwtAudience, expiresIn: "1h", ...opts });

beforeAll(resetDb);
afterAll(() => pool.end());

describe("migration và seed", () => {
  it("chạy lại lần hai không lỗi, không nhân đôi dữ liệu", async () => {
    expect(await migrate()).toEqual([]);
    await seed(PW);
    const c = async (t: string) => Number((await pool.query(`SELECT count(*) FROM ${t}`)).rows[0].count);
    expect([await c("users"), await c("assets"), await c("inspections")]).toEqual([3, 10, 6]);
    expect(await c("inspection_events")).toBe(13);
  });
});

describe("POST /api/auth/login", () => {
  it("đúng tài khoản: 200 và token hết hạn sau hạn đã chọn", async () => {
    const r = await login("tech-a@gmail.com");
    expect(r.status).toBe(200);
    const p = jwt.decode(r.body.accessToken) as jwt.JwtPayload;
    expect(p.exp! - p.iat!).toBe(8 * 3600);
  });
  it("sai mật khẩu và email lạ: 401 cùng thông báo", async () => {
    const a = await login("tech-a@gmail.com", "sai");
    const b = await login("khong-co@gmail.com");
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(a.body.message).toBe(b.body.message);
    expect(a.body.requestId).toBeTruthy();
  });
  it("thiếu password: 422, không stack trace", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: "tech-a@gmail.com" });
    expect(r.status).toBe(422);
    expect(r.body.message).toContain("password");
    expect(JSON.stringify(r.body)).not.toContain("at ");
  });
  it("JSON hỏng: 422", async () => {
    const r = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{x");
    expect(r.status).toBe(422);
  });
});

describe("GET /api/me", () => {
  it("token hợp lệ: 200 đúng người, vai trò từ DB", async () => {
    const t = (await login("manager@gmail.com")).body.accessToken;
    const r = await request(app).get("/api/me").set("Authorization", `Bearer ${t}`);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ email: "manager@gmail.com", role: "manager" });
  });
  it("token hỏng đều 401 có requestId", async () => {
    const { rows } = await pool.query("SELECT id FROM users LIMIT 1");
    const id = rows[0].id;
    const bad: Record<string, string | undefined> = {
      "không có token": undefined,
      "sai chữ ký": sign({}, "mot-khoa-khac-hoan-toan", id),
      "sai issuer": sign({ issuer: "khac" }, config.jwtSecret, id),
      "sai audience": sign({ audience: "khac" }, config.jwtSecret, id),
      "thuật toán lạ": jwt.sign({}, config.jwtSecret, { algorithm: "HS512", subject: id, issuer: config.jwtIssuer, audience: config.jwtAudience }),
      "alg none": jwt.sign({ sub: id, iss: config.jwtIssuer, aud: config.jwtAudience }, "", { algorithm: "none" }),
      "hết hạn": sign({ expiresIn: -10 }, config.jwtSecret, id),
      "user không tồn tại": sign({}, config.jwtSecret, "00000000-0000-0000-0000-000000000000"),
    };
    for (const [name, token] of Object.entries(bad)) {
      const r = await request(app).get("/api/me").set(token ? { Authorization: `Bearer ${token}` } : {});
      expect(r.status, name).toBe(401);
      expect(r.body.requestId, name).toBeTruthy();
    }
  });
  it("body có role/id bị bỏ qua: quyền theo DB", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: "tech-b@gmail.com", password: PW, role: "manager", id: "x" });
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${r.body.accessToken}`).send({ role: "manager" });
    expect(me.body.role).toBe("technician");
  });
  it("token mang claim role giả: vai trò vẫn lấy từ DB", async () => {
    const id = (await pool.query("SELECT id FROM users WHERE email = 'tech-b@gmail.com'")).rows[0].id;
    const t = jwt.sign({ role: "manager" }, config.jwtSecret, { algorithm: "HS256", subject: id, issuer: config.jwtIssuer, audience: config.jwtAudience, expiresIn: "1h" });
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${t}`);
    expect(me.body.role).toBe("technician");
  });
  it("body quá 1 MB trả 413 JSON, không phải 500", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: "a", password: "x".repeat(1_100_000) });
    expect(r.status).toBe(413);
    expect(r.body).toMatchObject({ code: "payload_too_large" });
    expect(r.body.requestId).toBeTruthy();
  });
});

describe("giới hạn đăng nhập sai", () => {
  afterEach(() => vi.useRealTimers());
  const wrong = async (email: string, times: number) => {
    for (let i = 0; i < times; i++) expect((await login(email, "sai")).status).toBe(401);
  };

  it("sau 5 lần sai: 429 kể cả đúng mật khẩu, không phân biệt hoa thường, hết 15 phút thì vào được", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await wrong("tech-b@gmail.com", 5);
    const r = await login("Tech-B@gmail.com");
    expect([r.status, r.body.code]).toEqual([429, "too_many_attempts"]);
    expect(r.body.message).toContain("15 phút");
    expect((await login("manager@gmail.com")).status).toBe(200);
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);
    expect((await login("tech-b@gmail.com")).status).toBe(200);
  });
  it("đăng nhập đúng thì đếm lại từ đầu", async () => {
    await wrong("manager@gmail.com", 4);
    expect((await login("manager@gmail.com")).status).toBe(200);
    await wrong("manager@gmail.com", 5);
  });
  it("gửi song song cũng chỉ được 5 lần", async () => {
    const all = await Promise.all(Array.from({ length: 8 }, () => login("song-song@gmail.com", "sai")));
    expect(all.map((r) => r.status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });
});
