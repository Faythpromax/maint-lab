// Phần chung của lệnh ghi trên phiếu: transaction, khóa dòng, action_receipts (ADR 0008).
import { createHash } from "node:crypto";
import type pg from "pg";
import { pool } from "../db/pool.js";
import { AppError } from "../middleware/errors.js";

export type Locked = { id: string; status: string; revision: number };

export const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

// Không phải người được giao và id không tồn tại cùng trả 404. userId null: manager, không lọc theo người được giao
export async function ownInspection(db: pg.Pool | pg.PoolClient, id: string, userId: string | null, lock = false): Promise<Locked> {
  // PostgreSQL không nhận NUL trong text
  const { rows } = id.includes("\0")
    ? { rows: [] }
    : await db.query(`SELECT id, status, revision FROM inspections WHERE id::text = $1 AND ($2::uuid IS NULL OR assigned_to = $2)${lock ? " FOR UPDATE" : ""}`, [id, userId]);
  if (!rows[0]) throw new AppError(404, "not_found", "Không tìm thấy");
  return rows[0];
}

type Action = { userId: string; action: string; requestId: string; inspectionId: string; payload: unknown[]; status: number; asManager?: boolean };

export function checkState(i: Locked, expectedRevision: number, status: string, message: string) {
  if (i.revision !== expectedRevision) throw new AppError(409, "revision_mismatch", "Phiếu đã thay đổi, hãy tải lại");
  if (i.status !== status) throw new AppError(409, "invalid_state", message);
}

// Đổi trạng thái: revision + 1 và đúng một event
export async function transition(client: pg.PoolClient, i: Locked, actorId: string, requestId: string, to: string, reason: string | null = null) {
  await client.query("UPDATE inspections SET status = $2, revision = revision + 1 WHERE id = $1", [i.id, to]);
  // clock_timestamp(): now() là giờ bắt đầu transaction, sai thứ tự khi phải chờ khóa
  await client.query(
    `INSERT INTO inspection_events (inspection_id, actor_id, from_status, to_status, reason, request_id, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,clock_timestamp())`,
    [i.id, actorId, i.status, to, reason, requestId],
  );
}

// `run` kiểm revision/trạng thái, ghi dữ liệu và trả body; `undo` dọn thứ nằm ngoài DB khi transaction hỏng
export async function runAction(
  a: Action,
  run: (client: pg.PoolClient, inspection: Locked) => Promise<{ revision: number }>,
  undo?: () => Promise<unknown>,
): Promise<unknown> {
  const client = await pool.connect();
  let committing = false;
  try {
    await client.query("BEGIN");
    const inspection = await ownInspection(client, a.inspectionId, a.asManager ? null : a.userId, true);
    const hash = sha256(JSON.stringify([inspection.id, ...a.payload]));
    const receipt = await client.query(
      "SELECT payload_hash, result FROM action_receipts WHERE user_id = $1 AND action = $2 AND request_id = $3",
      [a.userId, a.action, a.requestId],
    );
    let result: unknown;
    if (receipt.rows[0]) {
      if (receipt.rows[0].payload_hash !== hash) throw reused();
      result = receipt.rows[0].result;
    } else {
      const body = await run(client, inspection);
      await client.query(
        `INSERT INTO action_receipts (user_id, action, request_id, payload_hash, target_revision, status, result)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [a.userId, a.action, a.requestId, hash, body.revision, a.status, JSON.stringify(body)],
      );
      result = body;
    }
    committing = true;
    await client.query("COMMIT");
    return result;
  } catch (e) {
    // COMMIT mà không rõ kết quả (mất kết nối) thì có thể đã ghi: giữ file, file mồ côi vô hại hơn mất ảnh.
    // Lỗi dọn file không được chặn ROLLBACK, nếu không kết nối về pool còn giữ khóa phiếu
    if (!committing || (e as { severity?: string }).severity === "ERROR") await undo?.().catch((x) => console.error("Không xóa được file tải dở:", x.message));
    await client.query("ROLLBACK");
    // Cùng requestId chạy đồng thời trên hai phiếu: khóa dòng không chặn được, PK chặn
    if ((e as { constraint?: string }).constraint === "action_receipts_pkey") throw reused();
    throw e;
  } finally {
    client.release();
  }
}

const reused = () => new AppError(409, "request_id_reused", "requestId đã dùng cho một thao tác khác");
