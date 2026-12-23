import { readdirSync, rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

// config đọc env lúc import
const tmp = await vi.hoisted(async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  // Thư mục cha có dấu chấm không được làm đọc ảnh thành 404
  return (process.env.UPLOAD_DIR = mkdtempSync(join(tmpdir(), ".ml-up-")));
});

vi.mock("../src/services/photos.js", async (original) => {
  const m = await original<typeof import("../src/services/photos.js")>();
  return { ...m, removeFile: vi.fn(m.removeFile) };
});

import { createApp } from "../src/app.js";
import { removeFile } from "../src/services/photos.js";
import { pool } from "../src/db/pool.js";
import { bearers, count, resetDb } from "./db.js";
import { events, failInsert, make, row } from "./inspection.js";

const app = createApp();
const MB5 = 5 * 1024 * 1024;
let as: Awaited<ReturnType<typeof bearers>>;
let jpg: Buffer, png: Buffer;

const image = (width = 40, height = 30) => sharp({ create: { width, height, channels: 3, background: "#844" } });
const pad = (b: Buffer, size: number) => Buffer.concat([b, Buffer.alloc(size - b.length)]);

beforeAll(async () => {
  await resetDb();
  as = await bearers();
  jpg = await image().jpeg().toBuffer();
  png = await image().png().toBuffer();
});
afterAll(async () => {
  rmSync(tmp, { recursive: true, force: true });
  await pool.end();
});

type Opts = { file?: Buffer; type?: string; name?: string; field?: string; fields?: Record<string, string> };
function upload(who: object, id: string, o: Opts = {}) {
  const r = request(app).post(`/api/inspections/${id}/photos`).set(who as Record<string, string>);
  for (const [k, v] of Object.entries(o.fields ?? { requestId: "r1" })) r.field(k, v);
  return r.attach(o.field ?? "file", o.file ?? jpg, { filename: o.name ?? "a.jpg", contentType: o.type ?? "image/jpeg" });
}
const state = async () => [await count("photos"), readdirSync(tmp).length, await count("action_receipts")];
let seq = 0;
const rid = () => ({ requestId: `u${++seq}` });
const bytes = (who: Record<string, string>, id: string) =>
  request(app).get(`/api/photos/${id}/content`).set(who).buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on("data", (c: Buffer) => chunks.push(c));
    res.on("end", () => done(null, Buffer.concat(chunks)));
  });

describe("POST /api/inspections/:id/photos", () => {
  it("REQ-44, REQ-82, REQ-29: 401, 403, 404, không lưu gì", async () => {
    const id = await make("in_progress");
    const before = await state();
    const cases: [object, string, number, string][] = [
      [{}, id, 401, "unauthorized"],
      [as.manager, id, 403, "forbidden"],
      [as.techB, id, 404, "not_found"],
      [as.techA, "00000000-0000-0000-0000-000000000000", 404, "not_found"],
      [as.techA, "P001", 404, "not_found"],
    ];
    for (const [who, target, status, code] of cases) {
      const r = await upload(who, target, { fields: {}, file: Buffer.from("x") });
      expect([r.status, r.body.code], code).toEqual([status, code]);
    }
    expect(await state()).toEqual(before);
  });
  it("REQ-82, REQ-29: quyền kiểm trước khi đọc file", async () => {
    const id = await make("in_progress");
    // keep-alive: với "Connection: close" server đóng socket khi client còn đang gửi, ra ECONNRESET thay vì 403/404
    const server = app.listen(0);
    try {
      for (const [who, status] of [[as.manager, 403], [as.techB, 404]] as const) {
        const r = await request(server).post(`/api/inspections/${id}/photos`).set(who).set("Connection", "keep-alive").attach("file", pad(jpg, MB5 + 1), "a.jpg");
        expect(r.status).toBe(status);
      }
    } finally {
      server.close();
    }
  });
  it("width, height tính theo hướng EXIF", async () => {
    const id = await make("in_progress");
    const file = await image().withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const r = await upload(as.techA, id, { file, fields: rid() });
    expect((await pool.query("SELECT width, height FROM photos WHERE id = $1", [r.body.photo.id])).rows[0]).toEqual({ width: 30, height: 40 });
  });
  it("analysisVersion rỗng hoặc toàn khoảng trắng lưu null", async () => {
    const id = await make("in_progress");
    for (const analysisVersion of ["", "  "]) {
      const r = await upload(as.techA, id, { fields: { ...rid(), analysisVersion } });
      expect([r.status, r.body.photo?.analysisVersion]).toEqual([201, null]);
    }
  });
  it("khóa idempotency theo (người dùng, hành động, requestId)", async () => {
    const [mine, theirs] = [await make(), await make("assigned", "tech-b@gmail.com")];
    const start = (who: Record<string, string>, id: string) =>
      request(app).post(`/api/inspections/${id}/start`).set(who).send({ expectedRevision: 1, requestId: "chung" });
    expect((await start(as.techA, mine)).status).toBe(200);
    expect((await upload(as.techA, mine, { fields: { requestId: "chung" } })).status).toBe(201);
    expect((await start(as.techB, theirs)).status).toBe(200);
    expect((await upload(as.techB, theirs, { fields: { requestId: "chung" } })).status).toBe(201);
  });
  it("COMMIT bị server từ chối: không còn dòng photos hay file", async () => {
    const id = await make("in_progress");
    const before = await state();
    await pool.query("CREATE FUNCTION fail_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'loi thu'; END $$");
    await pool.query(
      "CREATE CONSTRAINT TRIGGER fail_commit AFTER INSERT ON action_receipts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fail_commit()",
    );
    try {
      expect((await upload(as.techA, id, { fields: rid() })).status).toBe(500);
    } finally {
      await pool.query("DROP TRIGGER fail_commit ON action_receipts");
      await pool.query("DROP FUNCTION fail_commit");
    }
    expect(await state()).toEqual(before);
  });
  it("xóa file lỗi vẫn ROLLBACK: lần tải sau trên cùng phiếu thành công", async () => {
    const id = await make("in_progress");
    vi.mocked(removeFile).mockRejectedValueOnce(new Error("EPERM"));
    const r = await failInsert("action_receipts", async () => await upload(as.techA, id, { fields: rid() }));
    expect(r.status).toBe(500);
    expect((await upload(as.techA, id, { fields: rid() })).status).toBe(201);
    expect((await row(id)).revision).toBe(2);
  });
  it("REQ-67: JPEG và PNG: 201, lưu số đo, width, height, revision +1, không event", async () => {
    const id = await make("in_progress");
    const r = await upload(as.techA, id, { fields: { ...rid(), brightness: "12.5", analysisVersion: "v1" } });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({
      revision: 2,
      photo: {
        id: expect.any(String), mimeType: "image/jpeg", size: jpg.length, brightness: 12.5, analysisVersion: "v1",
        createdAt: expect.stringMatching(/\.\d{3}Z$/), uploader: { id: expect.any(String), name: expect.any(String), email: "tech-a@gmail.com" },
      },
    });
    const p = await upload(as.techA, id, { file: png, type: "image/png", name: "a.png", fields: rid() });
    expect([p.status, p.body.revision, p.body.photo.mimeType, p.body.photo.brightness, p.body.photo.analysisVersion]).toEqual([201, 3, "image/png", null, null]);
    expect((await pool.query("SELECT width, height FROM photos WHERE id = $1", [p.body.photo.id])).rows[0]).toEqual({ width: 40, height: 30 });
    expect(await row(id)).toEqual({ status: "in_progress", revision: 3 });
    expect(await events(id)).toEqual([]);
  });
  it("REQ-69: phiếu không in_progress: 409, không lưu file", async () => {
    for (const status of ["assigned", "submitted", "approved"]) {
      const id = await make(status);
      const before = await state();
      const r = await upload(as.techA, id, { fields: rid() });
      expect([r.status, r.body.code], status).toEqual([409, "invalid_state"]);
      expect(await state()).toEqual(before);
    }
  });
  it("REQ-20: đúng 5 MiB: 201; 5 MiB + 1: 413", async () => {
    const id = await make("in_progress");
    const ok = await upload(as.techA, id, { file: pad(jpg, MB5), fields: rid() });
    expect([ok.status, ok.body.photo?.size]).toEqual([201, MB5]);
    const before = await state();
    const big = await upload(as.techA, id, { file: pad(jpg, MB5 + 1), fields: rid() });
    expect([big.status, big.body.code]).toEqual([413, "payload_too_large"]);
    expect(await state()).toEqual(before);
  });
  it("REQ-76: file sai: 422, không lưu gì", async () => {
    const id = await make("in_progress");
    const before = await state();
    const noise = await sharp({ create: { width: 200, height: 200, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 40 }, background: "#000" } }).jpeg().toBuffer();
    const broken = Buffer.from(png);
    broken.fill(0xab, 45, broken.length - 12);
    const huge = await image(8001, 8000).png().toBuffer();
    const gif = await image().gif().toBuffer();
    const send = () => request(app).post(`/api/inspections/${id}/photos`).set(as.techA);
    const cases: Record<string, () => PromiseLike<{ status: number; body: { code: string } }>> = {
      GIF: () => upload(as.techA, id, { file: gif, type: "image/gif", fields: rid() }),
      "GIF khai là jpeg": () => upload(as.techA, id, { file: gif, fields: rid() }),
      "chữ đổi đuôi .jpg": () => upload(as.techA, id, { file: Buffer.from("xin chao"), fields: rid() }),
      "MIME không khớp magic": () => upload(as.techA, id, { file: png, fields: rid() }),
      "MIME lạ": () => upload(as.techA, id, { type: "text/plain", fields: rid() }),
      "rỗng": () => upload(as.techA, id, { file: Buffer.alloc(0), fields: rid() }),
      "thiếu file": () => send().field("requestId", "x"),
      "2 file": () => upload(as.techA, id, { fields: rid() }).attach("file", jpg, "b.jpg"),
      "sai tên trường": () => upload(as.techA, id, { field: "photo", fields: rid() }),
      "không phải multipart": () => send().send({ requestId: "x" }),
      "không body": () => send(),
      "multipart không boundary": () => send().set("Content-Type", "multipart/form-data").send("x"),
      "multipart cụt": () => send().set("Content-Type", "multipart/form-data; boundary=b").send('--b\r\nContent-Disposition: form-data; name="requestId"\r\n\r\nx'),
      "thừa trường": () => upload(as.techA, id, { fields: { ...rid(), brightness: "1", analysisVersion: "1", a: "1" } }),
      "ảnh cụt": () => upload(as.techA, id, { file: noise.subarray(0, noise.length / 2), fields: rid() }),
      "ảnh hỏng": () => upload(as.techA, id, { file: broken, type: "image/png", fields: rid() }),
      "quá 64 triệu điểm ảnh": () => upload(as.techA, id, { file: huge, type: "image/png", fields: rid() }),
    };
    for (const [name, run] of Object.entries(cases)) {
      const r = await run();
      expect([r.status, r.body.code], name).toEqual([422, "invalid_input"]);
    }
    expect(await state()).toEqual(before);
  });
  it("REQ-64: requestId, brightness, analysisVersion sai: 422", async () => {
    const id = await make("in_progress");
    const before = await state();
    for (const fields of [
      {}, { requestId: "" }, { requestId: "a".repeat(101) },
      { requestId: "a", brightness: "" }, { requestId: "a", brightness: " " }, { requestId: "a", brightness: "-1" },
      { requestId: "a", brightness: "256" }, { requestId: "a", brightness: "toi" }, { requestId: "a", analysisVersion: "v".repeat(51) },
    ] as Record<string, string>[]) {
      const r = await upload(as.techA, id, { fields });
      expect([r.status, r.body.code], JSON.stringify(fields)).toEqual([422, "invalid_input"]);
    }
    expect(await state()).toEqual(before);
  });
  it("REQ-32: gửi lặp tuần tự và đồng thời: cùng kết quả, 1 ảnh", async () => {
    const id = await make("in_progress");
    const [photos, files] = await state();
    const fields = rid();
    const rs = await Promise.all([1, 2, 3].map(() => upload(as.techA, id, { fields })));
    rs.push(await upload(as.techA, id, { fields }));
    for (const r of rs) expect([r.status, r.body]).toEqual([201, rs[0].body]);
    expect((await state()).slice(0, 2)).toEqual([photos + 1, files + 1]);
    expect((await row(id)).revision).toBe(2);
  });
  it("REQ-32: dùng lại requestId cho file, số đo hoặc phiếu khác: 409", async () => {
    const [id, other] = [await make("in_progress"), await make("in_progress")];
    const fields = rid();
    await upload(as.techA, id, { fields });
    const before = await state();
    for (const r of [
      await upload(as.techA, id, { fields, file: png, type: "image/png" }),
      await upload(as.techA, id, { fields: { ...fields, brightness: "1" } }),
      await upload(as.techA, id, { fields: { ...fields, analysisVersion: "v2" } }),
      await upload(as.techA, other, { fields }),
    ]) expect([r.status, r.body.code]).toEqual([409, "request_id_reused"]);
    expect(await state()).toEqual(before);
  });
  it("REQ-25: gửi lại sau khi phiếu đã submitted: 201 kết quả cũ", async () => {
    const id = await make("in_progress");
    const fields = rid();
    const a = await upload(as.techA, id, { fields });
    await pool.query("UPDATE inspections SET status = 'submitted' WHERE id = $1", [id]);
    const b = await upload(as.techA, id, { fields });
    expect([b.status, b.body]).toEqual([201, a.body]);
  });
  it("REQ-25: transaction hỏng thì không còn dòng photos hay file", async () => {
    const id = await make("in_progress");
    const before = await state();
    const r = await failInsert("action_receipts", async () => await upload(as.techA, id, { fields: rid() }));
    expect(r.status).toBe(500);
    expect(await state()).toEqual(before);
    expect((await row(id)).revision).toBe(1);
  });
  it("REQ-20: ảnh thứ 21: 422 too_many_photos, kể cả khi gửi đồng thời", async () => {
    const id = await make("in_progress");
    for (let i = 0; i < 19; i++) expect((await upload(as.techA, id, { fields: rid() })).status).toBe(201);
    const rs = await Promise.all([upload(as.techA, id, { fields: rid() }), upload(as.techA, id, { fields: rid() })]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 422]);
    expect(rs.find((r) => r.status === 422)!.body.code).toBe("too_many_photos");
    expect((await pool.query("SELECT count(*)::int AS n FROM photos WHERE inspection_id = $1", [id])).rows[0].n).toBe(20);
  });
});

describe("đọc ảnh", () => {
  it("REQ-66: manager, người được giao: đúng byte; tech khác, id lạ: 404; không token: 401", async () => {
    const id = await make("in_progress");
    const photo = (await upload(as.techA, id, { file: png, type: "image/png", fields: rid() })).body.photo.id;
    for (const who of [as.manager, as.techA]) {
      const r = await bytes(who, photo);
      expect(r.status).toBe(200);
      expect(Buffer.compare(r.body as Buffer, png)).toBe(0);
      expect(r.headers).toMatchObject({ "content-type": "image/png", "x-content-type-options": "nosniff", "cache-control": "private, no-store" });
    }
    expect((await bytes(as.techA, photo).set("Range", "bytes=999999-")).status).toBe(200);
    for (const [who, target] of [[as.techB, photo], [as.techA, "00000000-0000-0000-0000-000000000000"], [as.techA, "x"], [as.techA, "%00"]] as const) {
      const r = await request(app).get(`/api/photos/${target}/content`).set(who);
      expect([r.status, r.body.code], target).toEqual([404, "not_found"]);
    }
    expect((await request(app).get(`/api/photos/${photo}/content`)).status).toBe(401);
  });
  it("mất file trên đĩa: 500 dạng JSON, không mang Content-Type của ảnh", async () => {
    const id = await make("in_progress");
    const photo = (await upload(as.techA, id, { fields: rid() })).body.photo.id;
    const { storage_key } = (await pool.query("SELECT storage_key FROM photos WHERE id = $1", [photo])).rows[0];
    rmSync(`${tmp}/${storage_key}`);
    const r = await request(app).get(`/api/photos/${photo}/content`).set(as.techA);
    expect([r.status, r.body.code]).toEqual([500, "internal_error"]);
    expect(r.headers["content-type"]).toMatch(/^application\/json/);
  });
  it("REQ-37: chi tiết trả ảnh mới nhất trước, không có storage_key; danh sách không có photos", async () => {
    const id = await make("in_progress");
    const a = (await upload(as.techA, id, { fields: rid() })).body.photo;
    const b = (await upload(as.techA, id, { fields: rid() })).body.photo;
    for (const who of [as.manager, as.techA]) {
      const r = await request(app).get(`/api/inspections/${id}`).set(who);
      expect(r.body.photos).toEqual([b, a]);
      expect(r.body.revision).toBe(3);
      expect(JSON.stringify(r.body)).not.toMatch(/storage|ml-up-/i);
    }
    const list = (await request(app).get("/api/inspections").set(as.techA)).body;
    expect(list.every((i: object) => !("photos" in i))).toBe(true);
  });
});
