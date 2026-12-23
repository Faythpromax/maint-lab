import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { bearers, count, resetDb, userId } from "./db.js";
import { events, failInsert, make, row } from "./inspection.js";

const app = createApp();
let as: Awaited<ReturnType<typeof bearers>>;

beforeAll(async () => {
  await resetDb();
  as = await bearers();
});
afterAll(() => pool.end());

const start = (who: object, id: string, body: object = { expectedRevision: 1, requestId: `r-${id}` }) =>
  request(app).post(`/api/inspections/${id}/start`).set(who as Record<string, string>).send(body);
const untouched = async (id: string) => {
  expect(await row(id)).toEqual({ status: "assigned", revision: 1 });
  expect(await events(id)).toEqual([]);
};

describe("POST /api/inspections/:id/start", () => {
  it("REQ-44: không token: 401", async () => {
    const id = await make();
    const r = await start({}, id);
    expect([r.status, r.body.code]).toEqual([401, "unauthorized"]);
    await untouched(id);
  });
  it("REQ-82: manager: 403, kể cả body hỏng", async () => {
    const id = await make();
    for (const body of [undefined, {}]) {
      const r = await start(as.manager, id, body);
      expect([r.status, r.body.code]).toEqual([403, "forbidden"]);
    }
    await untouched(id);
  });
  it("REQ-29: phiếu người khác, id lạ, id sai định dạng: 404 (trước 422)", async () => {
    const id = await make();
    for (const [who, target] of [[as.techB, id], [as.techA, "00000000-0000-0000-0000-000000000000"], [as.techA, "P001"], [as.techA, "%00"]] as const) {
      const r = await start(who, target, {});
      expect([r.status, r.body.code], target).toEqual([404, "not_found"]);
    }
    await untouched(id);
  });
  it("REQ-82, REQ-29: quyền kiểm trước khi đọc body", async () => {
    const id = await make();
    for (const [who, status] of [[as.manager, 403], [as.techB, 404]] as const) {
      const r = await request(app).post(`/api/inspections/${id}/start`).set(who).set("Content-Type", "application/json").send("{");
      expect(r.status).toBe(status);
    }
  });
  it("REQ-73: revision kiểm trước trạng thái", async () => {
    const id = await make("in_progress");
    const r = await start(as.techA, id, { expectedRevision: 2, requestId: "cu" });
    expect([r.status, r.body.code]).toEqual([409, "revision_mismatch"]);
  });
  it("hai lần bắt đầu đồng thời khác requestId: một 200, một 409, một event", async () => {
    const id = await make();
    const rs = await Promise.all(["x1", "x2"].map((requestId) => start(as.techA, id, { expectedRevision: 1, requestId })));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await events(id)).toHaveLength(1);
  });
  it("REQ-16: assigned → in_progress, revision +1, đúng 1 event có request_id", async () => {
    const id = await make();
    const r = await start(as.techA, id, { expectedRevision: 1, requestId: "ok-1" });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id, status: "in_progress", revision: 2, photos: [] });
    expect(r.body.events).toEqual([
      { id: expect.any(String), from: "assigned", to: "in_progress", reason: null, actor: expect.objectContaining({ email: "tech-a@gmail.com" }), createdAt: expect.stringMatching(/\.\d{3}Z$/) },
    ]);
    expect(await events(id)).toMatchObject([{ request_id: "ok-1", actor_id: await userId("tech-a@gmail.com") }]);
    expect((await request(app).get(`/api/inspections/${id}`).set(as.techA)).body).toEqual(r.body);
  });
  it("REQ-73: revision lệch: 409, không ghi, không lưu receipt", async () => {
    const id = await make();
    const receipts = await count("action_receipts");
    const r = await start(as.techA, id, { expectedRevision: 2, requestId: "lech" });
    expect([r.status, r.body.code]).toEqual([409, "revision_mismatch"]);
    await untouched(id);
    expect(await count("action_receipts")).toBe(receipts);
  });
  it("INV-7: phiếu không assigned, đúng revision: 409", async () => {
    for (const status of ["in_progress", "submitted", "approved"]) {
      const id = await make(status);
      const r = await start(as.techA, id);
      expect([r.status, r.body.code], status).toEqual([409, "invalid_state"]);
      expect(await row(id)).toEqual({ status, revision: 1 });
    }
  });
  it("REQ-32: gửi lặp tuần tự: cùng kết quả, 1 event", async () => {
    const id = await make();
    const a = await start(as.techA, id);
    const b = await start(as.techA, id);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(b.body).toEqual(a.body);
    expect(await events(id)).toHaveLength(1);
  });
  it("REQ-32: gửi lặp đồng thời: cùng kết quả, 1 event", async () => {
    const id = await make();
    const rs = await Promise.all([start(as.techA, id), start(as.techA, id), start(as.techA, id)]);
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200]);
    for (const r of rs) expect(r.body).toEqual(rs[0].body);
    expect(await events(id)).toHaveLength(1);
  });
  it("REQ-32: dùng lại requestId cho nội dung hoặc phiếu khác: 409", async () => {
    const [id, other] = [await make(), await make()];
    await start(as.techA, id, { expectedRevision: 1, requestId: "mot-lan" });
    for (const r of [
      await start(as.techA, id, { expectedRevision: 2, requestId: "mot-lan" }),
      await start(as.techA, other, { expectedRevision: 1, requestId: "mot-lan" }),
    ]) expect([r.status, r.body.code]).toEqual([409, "request_id_reused"]);
    await untouched(other);
  });
  it("REQ-32: cùng requestId đồng thời trên hai phiếu: một thành công, một request_id_reused", async () => {
    const ids = [await make(), await make()];
    const rs = await Promise.all(ids.map((id) => start(as.techA, id, { expectedRevision: 1, requestId: "hai-phieu" })));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(rs.find((r) => r.status === 409)!.body.code).toBe("request_id_reused");
    expect((await Promise.all(ids.map(events))).flat()).toHaveLength(1);
  });
  it("REQ-64: body sai: 422, không ghi", async () => {
    const id = await make();
    for (const body of [
      {}, { requestId: "a" }, { expectedRevision: 1 }, { expectedRevision: 0, requestId: "a" }, { expectedRevision: 1.5, requestId: "a" },
      { expectedRevision: "1", requestId: "a" }, { expectedRevision: 1, requestId: "" }, { expectedRevision: 1, requestId: "a".repeat(101) },
      { expectedRevision: 1, requestId: "a\0" }, { expectedRevision: 1, requestId: 5 },
    ]) {
      const r = await start(as.techA, id, body);
      expect([r.status, r.body.code], JSON.stringify(body)).toEqual([422, "invalid_input"]);
    }
    await untouched(id);
  });
  it("REQ-46: ghi event lỗi thì phiếu không đổi", async () => {
    const id = await make();
    expect((await failInsert("inspection_events", async () => await start(as.techA, id))).status).toBe(500);
    await untouched(id);
  });
});
