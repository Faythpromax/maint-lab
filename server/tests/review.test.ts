import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

// config đọc env lúc import
const tmp = await vi.hoisted(async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  return (process.env.UPLOAD_DIR = mkdtempSync(join(tmpdir(), "ml-rv-")));
});

import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { bearers, count, resetDb, userId } from "./db.js";
import { events, failInsert, make, row } from "./inspection.js";

const app = createApp();
let as: Awaited<ReturnType<typeof bearers>>;
let jpg: Buffer;

beforeAll(async () => {
  await resetDb();
  as = await bearers();
  jpg = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#844" } }).jpeg().toBuffer();
});
afterAll(async () => {
  rmSync(tmp, { recursive: true, force: true });
  await pool.end();
});

type Who = Record<string, string>;
type Cmd = "submit" | "approve" | "reject";
const CMDS: Cmd[] = ["submit", "approve", "reject"];
let seq = 0;
const rid = () => `rv${++seq}`;

const body = (cmd: Cmd, expectedRevision = 1, requestId = rid()) =>
  ({ expectedRevision, requestId, ...(cmd === "reject" ? { reason: "Ảnh mờ" } : {}) });
const send = (cmd: string, who: object, id: string, b: object) =>
  request(app).post(`/api/inspections/${id}/${cmd}`).set(who as Who).send(b);
const by = (cmd: Cmd) => (cmd === "submit" ? as.techA : as.manager);
const upload = (id: string) =>
  request(app).post(`/api/inspections/${id}/photos`).set(as.techA).field("requestId", rid())
    .attach("file", jpg, { filename: "a.jpg", contentType: "image/jpeg" });

// Ảnh giả ghi thẳng DB: đủ cho điều kiện nộp và giới hạn
async function addPhotos(id: string, n = 1) {
  await pool.query(
    `INSERT INTO photos (inspection_id, storage_key, mime_type, size_bytes, created_by, created_at)
     SELECT $1, gen_random_uuid()::text, 'image/jpeg', 1, $2, clock_timestamp() FROM generate_series(1, $3::int)`,
    [id, await userId("tech-a@gmail.com"), n],
  );
}
// Phiếu đủ điều kiện cho lệnh `cmd`
async function ready(cmd: Cmd) {
  const id = await make(cmd === "submit" ? "in_progress" : "submitted");
  if (cmd === "submit") await addPhotos(id);
  return id;
}
const untouched = async (id: string, status: string, revision = 1) => {
  expect(await row(id)).toEqual({ status, revision });
  expect(await events(id)).toEqual([]);
};
const from = (cmd: Cmd) => (cmd === "submit" ? "in_progress" : "submitted");

describe("nộp, duyệt, trả lại", () => {
  it("REQ-23, REQ-27: nộp: 200 submitted, reason = ghi chú đã trim hoặc null", async () => {
    for (const [note, reason] of [["  xong rồi  ", "xong rồi"], ["   ", null], [undefined, null], ["a".repeat(2000), "a".repeat(2000)]] as const) {
      const id = await ready("submit");
      const r = await send("submit", as.techA, id, { expectedRevision: 1, requestId: rid(), note });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ id, status: "submitted", revision: 2, submittedAt: expect.any(String) });
      expect(r.body.events).toMatchObject([{ from: "in_progress", to: "submitted", reason, actor: { email: "tech-a@gmail.com" } }]);
    }
  });
  it("REQ-21: chưa có ảnh: 422 photo_required, không đổi", async () => {
    const id = await make("in_progress");
    const r = await send("submit", as.techA, id, body("submit"));
    expect([r.status, r.body.code]).toEqual([422, "photo_required"]);
    await untouched(id, "in_progress");
  });
  it("REQ-30, REQ-31: duyệt: 200 approved, 1 event", async () => {
    const id = await ready("approve");
    const r = await send("approve", as.manager, id, body("approve"));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id, status: "approved", revision: 2, approvedAt: expect.any(String) });
    expect(r.body.events).toMatchObject([{ from: "submitted", to: "approved", reason: null, actor: { email: "manager@gmail.com" } }]);
    expect(await events(id)).toHaveLength(1);
  });
  it("REQ-33, REQ-35: trả lại: 200 in_progress, event giữ lý do", async () => {
    const id = await ready("reject");
    const r = await send("reject", as.manager, id, { ...body("reject"), reason: "  Chụp lại  " });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id, status: "in_progress", revision: 2 });
    expect(r.body.events).toMatchObject([{ from: "submitted", to: "in_progress", reason: "Chụp lại", actor: { email: "manager@gmail.com" } }]);
  });
  it("REQ-34: lý do trống: 422", async () => {
    const id = await ready("reject");
    for (const reason of [undefined, "", "   ", null]) {
      const r = await send("reject", as.manager, id, { expectedRevision: 1, requestId: rid(), reason });
      expect([r.status, r.body.code], String(reason)).toEqual([422, "invalid_input"]);
    }
    await untouched(id, "submitted");
  });
  it("REQ-44: không token: 401", async () => {
    for (const cmd of CMDS) {
      const id = await ready(cmd);
      const r = await send(cmd, {}, id, body(cmd));
      expect([r.status, r.body.code], cmd).toEqual([401, "unauthorized"]);
      await untouched(id, from(cmd));
    }
  });
  it("REQ-29, REQ-82: nộp sai người: 403 / 404 / 404", async () => {
    const id = await ready("submit");
    for (const [who, target, status] of [
      [as.manager, id, 403], [as.techB, id, 404], [as.techA, "00000000-0000-0000-0000-000000000000", 404], [as.techA, "P001", 404],
    ] as const) {
      expect((await send("submit", who, target, body("submit"))).status).toBe(status);
    }
    await untouched(id, "in_progress");
  });
  it("REQ-39, REQ-45: kỹ thuật viên duyệt, trả lại: 403, kể cả body có role", async () => {
    for (const cmd of ["approve", "reject"] as const) {
      const id = await ready(cmd);
      for (const who of [as.techA, as.techB]) {
        const r = await send(cmd, who, id, { ...body(cmd), role: "manager" });
        expect([r.status, r.body.code], cmd).toEqual([403, "forbidden"]);
      }
      await untouched(id, "submitted");
    }
  });
  it("REQ-13, REQ-29: manager duyệt, trả lại id không có: 404", async () => {
    for (const cmd of ["approve", "reject"] as const) {
      for (const target of ["00000000-0000-0000-0000-000000000000", "P001", "%00"]) {
        for (const b of [body(cmd), {}]) {
          const r = await send(cmd, as.manager, target, b);
          expect([r.status, r.body.code], `${cmd} ${target}`).toEqual([404, "not_found"]);
        }
      }
    }
  });
  it("REQ-29, REQ-39: quyền kiểm trước khi đọc body", async () => {
    const id = await ready("submit");
    for (const [cmd, who, status] of [
      ["submit", as.manager, 403], ["submit", as.techB, 404], ["approve", as.techA, 403], ["reject", as.techA, 403],
    ] as const) {
      const r = await request(app).post(`/api/inspections/${id}/${cmd}`).set(who).set("Content-Type", "application/json").send("{");
      expect(r.status, cmd).toBe(status);
    }
    await untouched(id, "in_progress");
  });
  it("REQ-40, REQ-41, INV-7: sai trạng thái: 409 invalid_state", async () => {
    for (const cmd of CMDS) {
      for (const status of ["assigned", "in_progress", "submitted", "approved"].filter((s) => s !== from(cmd))) {
        const id = await make(status);
        const r = await send(cmd, by(cmd), id, body(cmd));
        expect([r.status, r.body.code], `${cmd} ${status}`).toEqual([409, "invalid_state"]);
        await untouched(id, status);
      }
    }
  });
  it("REQ-73: revision lệch: 409 (kiểm trước trạng thái và ảnh), không receipt", async () => {
    for (const cmd of CMDS) {
      for (const status of [from(cmd), "approved"]) {
        const id = await make(status);
        const receipts = await count("action_receipts");
        const r = await send(cmd, by(cmd), id, body(cmd, 2));
        expect([r.status, r.body.code], cmd).toEqual([409, "revision_mismatch"]);
        await untouched(id, status);
        expect(await count("action_receipts")).toBe(receipts);
      }
    }
  });
  it("REQ-25, REQ-32: gửi lặp tuần tự và đồng thời: cùng body, 1 event", async () => {
    for (const cmd of CMDS) {
      const id = await ready(cmd);
      const b = body(cmd);
      const rs = await Promise.all([1, 2, 3].map(() => send(cmd, by(cmd), id, b)));
      rs.push(await send(cmd, by(cmd), id, b));
      for (const r of rs) expect([r.status, r.body], cmd).toEqual([200, rs[0].body]);
      expect(await events(id)).toHaveLength(1);
    }
  });
  it("REQ-32: dùng lại requestId cho nội dung hoặc phiếu khác: 409 request_id_reused", async () => {
    for (const cmd of CMDS) {
      const [id, other] = [await ready(cmd), await ready(cmd)];
      const b = body(cmd);
      expect((await send(cmd, by(cmd), id, b)).status).toBe(200);
      const changed = [{ ...b, expectedRevision: 2 }, ...(cmd === "submit" ? [{ ...b, note: "khác" }] : []), ...(cmd === "reject" ? [{ ...b, reason: "khác" }] : [])];
      for (const r of [...(await Promise.all(changed.map((c) => send(cmd, by(cmd), id, c)))), await send(cmd, by(cmd), other, b)]) {
        expect([r.status, r.body.code], cmd).toEqual([409, "request_id_reused"]);
      }
      await untouched(other, from(cmd));
    }
  });
  it("REQ-31: duyệt và trả lại đồng thời: một 200, một 409, 1 event", async () => {
    const id = await ready("approve");
    const rs = await Promise.all((["approve", "reject"] as const).map((cmd) => send(cmd, as.manager, id, body(cmd))));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(rs.find((r) => r.status === 409)!.body.code).toBe("revision_mismatch");
    expect(await events(id)).toHaveLength(1);
  });
  it("REQ-20: bị trả lại thì tải thêm được 20 ảnh, ảnh cũ còn", async () => {
    const id = await make("in_progress");
    await addPhotos(id, 20);
    expect((await send("submit", as.techA, id, body("submit", 1))).status).toBe(200);
    expect((await send("reject", as.manager, id, body("reject", 2))).status).toBe(200);
    expect((await upload(id)).status).toBe(201);
    await addPhotos(id, 18);
    expect((await upload(id)).status).toBe(201);
    const r = await upload(id);
    expect([r.status, r.body.code]).toEqual([422, "too_many_photos"]);
    const full = (await request(app).get(`/api/inspections/${id}`).set(as.techA)).body;
    expect(full.photos).toHaveLength(40);
    expect((await send("submit", as.techA, id, body("submit", full.revision))).status).toBe(200);
  });
  it("REQ-21: trả lại phiếu khác không làm mất ảnh tính được", async () => {
    const a = await ready("submit");
    const b = await ready("reject");
    expect((await send("reject", as.manager, b, body("reject"))).status).toBe(200);
    expect((await send("submit", as.techA, a, body("submit"))).status).toBe(200);
  });
  it("REQ-21: chỉ lần trả lại mới nhất tính", async () => {
    const id = await make("in_progress");
    let revision = 1;
    const run = async (cmd: Cmd) => {
      const r = await send(cmd, by(cmd), id, body(cmd, revision));
      if (r.status === 200) revision = r.body.revision;
      return r;
    };
    const addPhoto = async () => {
      const r = await upload(id);
      expect(r.status).toBe(201);
      revision = r.body.revision;
    };
    for (let i = 0; i < 2; i++) {
      await addPhoto();
      expect((await run("submit")).status).toBe(200);
      expect((await run("reject")).status).toBe(200);
      const r = await run("submit");
      expect([r.status, r.body.code]).toEqual([422, "photo_required"]);
    }
    await addPhoto();
    expect((await run("submit")).status).toBe(200);
  });
  it("REQ-64: body sai: 422, không ghi", async () => {
    for (const cmd of CMDS) {
      const id = await ready(cmd);
      const ok = body(cmd);
      const extra = cmd === "submit" ? "note" : cmd === "reject" ? "reason" : null;
      for (const b of [
        {}, { ...ok, expectedRevision: undefined }, { ...ok, expectedRevision: 0 }, { ...ok, expectedRevision: 1.5 }, { ...ok, expectedRevision: "1" },
        { ...ok, requestId: undefined }, { ...ok, requestId: "" }, { ...ok, requestId: "a".repeat(101) }, { ...ok, requestId: "a\0" }, { ...ok, requestId: 5 },
        ...(extra ? [{ ...ok, [extra]: "a".repeat(2001) }, { ...ok, [extra]: "a\0" }, { ...ok, [extra]: 5 }] : []),
      ]) {
        const r = await send(cmd, by(cmd), id, b);
        expect([r.status, r.body.code], `${cmd} ${JSON.stringify(b).slice(0, 100)}`).toEqual([422, "invalid_input"]);
      }
      await untouched(id, from(cmd));
    }
  });
  it("REQ-21, INV-7: tải ảnh và nộp đồng thời: đúng một lệnh thành công", async () => {
    for (let i = 0; i < 5; i++) {
      const id = await ready("submit");
      const [up, sub] = await Promise.all([upload(id), send("submit", as.techA, id, body("submit"))]);
      if (sub.status === 200) expect([up.status, up.body.code]).toEqual([409, "invalid_state"]);
      else expect([up.status, sub.status, sub.body.code]).toEqual([201, 409, "revision_mismatch"]);
      expect((await row(id)).revision).toBe(2);
    }
  });
  it("REQ-46: ghi event lỗi thì status, revision giữ nguyên", async () => {
    for (const cmd of CMDS) {
      const id = await ready(cmd);
      expect((await failInsert("inspection_events", async () => await send(cmd, by(cmd), id, body(cmd)))).status).toBe(500);
      await untouched(id, from(cmd));
    }
  });
  it("REQ-35, REQ-36: giao → bắt đầu → ảnh → nộp → trả lại → ảnh → nộp → duyệt", async () => {
    const created = await request(app).post("/api/inspections").set(as.manager)
      .send({ assetId: await freeAsset(), assignedTo: await userId("tech-a@gmail.com"), dueAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(created.status).toBe(201);
    const id = created.body.id;
    expect((await send("start", as.techA, id, body("submit", 1))).status).toBe(200);
    const first = await upload(id);
    expect((await send("submit", as.techA, id, { ...body("submit", 3), note: "lượt 1" })).status).toBe(200);
    expect((await send("reject", as.manager, id, body("reject", 4))).status).toBe(200);
    const second = await upload(id);
    expect((await send("submit", as.techA, id, { ...body("submit", 6), note: "lượt 2" })).status).toBe(200);
    expect((await send("approve", as.manager, id, body("approve", 7))).status).toBe(200);

    const r = (await request(app).get(`/api/inspections/${id}`).set(as.manager)).body;
    expect([r.status, r.revision]).toEqual(["approved", 8]);
    const [m, t] = ["manager@gmail.com", "tech-a@gmail.com"];
    expect(r.events.map((e: { from: string; to: string; reason: string; actor: { email: string } }) => [e.from, e.to, e.actor.email, e.reason])).toEqual([
      [null, "assigned", m, null],
      ["assigned", "in_progress", t, null],
      ["in_progress", "submitted", t, "lượt 1"],
      ["submitted", "in_progress", m, "Ảnh mờ"],
      ["in_progress", "submitted", t, "lượt 2"],
      ["submitted", "approved", m, null],
    ]);
    const times = r.events.map((e: { createdAt: string }) => e.createdAt);
    expect(times).toEqual([...times].sort());
    // events[4]: lần nộp mới nhất, events[5]: duyệt
    expect([r.submittedAt, r.approvedAt].map((s: string) => Date.parse(s))).toEqual([times[4], times[5]].map((s: string) => Date.parse(s)));
    expect(r.photos).toEqual([second.body.photo, first.body.photo]);
  });
});

async function freeAsset() {
  const { rows } = await pool.query("INSERT INTO assets (code, name, location) VALUES ('FLOW-1','x','') RETURNING id");
  return rows[0].id;
}
