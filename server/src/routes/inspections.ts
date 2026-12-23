import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { requireAuth, requireManager, requireUser } from "../middleware/auth.js";
import { jsonBody, parseBody, text } from "../middleware/body.js";
import { AppError } from "../middleware/errors.js";

const createBody = z.object({
  assetId: z.uuid(),
  assignedTo: z.uuid(),
  // Chặn trên: đổi sang UTC vượt năm 9999 thì ra "+010000-…", PostgreSQL không nhận
  dueAt: z.iso.datetime({ offset: true }).refine((s) => Date.parse(s) > Date.now() && Date.parse(s) < Date.UTC(9999, 11, 31))
    // PostgreSQL chỉ nhận offset tới ±15:59: đổi sang UTC
    .transform((s) => new Date(s).toISOString()),
  note: text(2000).default(""),
});

const select = `
  SELECT i.id, i.code, i.status, i.revision, i.due_at AS "dueAt", i.note, i.created_at AS "createdAt",
    (SELECT max(created_at) FROM inspection_events WHERE inspection_id = i.id AND to_status = 'submitted') AS "submittedAt",
    (SELECT max(created_at) FROM inspection_events WHERE inspection_id = i.id AND to_status = 'approved') AS "approvedAt",
    json_build_object('id', a.id, 'code', a.code, 'name', a.name, 'location', a.location) AS asset,
    json_build_object('id', u.id, 'name', u.display_name, 'email', u.email) AS assignee
  FROM inspections i
  JOIN assets a ON a.id = i.asset_id
  JOIN users u ON u.id = i.assigned_to`;

// Phiếu người khác và id không tồn tại cùng trả 404
async function detail(id: string, userId: string, isManager: boolean) {
  // PostgreSQL không nhận NUL trong text
  if (id.includes("\0")) throw new AppError(404, "not_found", "Không tìm thấy");
  const { rows } = await pool.query(`${select} WHERE i.id::text = $1 AND ($2 OR i.assigned_to = $3)`, [id, isManager, userId]);
  if (!rows[0]) throw new AppError(404, "not_found", "Không tìm thấy");
  const events = await pool.query(
    `SELECT e.id, e.from_status AS "from", e.to_status AS "to", e.reason,
       json_build_object('id', u.id, 'name', u.display_name, 'email', u.email) AS actor,
       e.created_at AS "createdAt"
     FROM inspection_events e JOIN users u ON u.id = e.actor_id
     WHERE e.inspection_id = $1 ORDER BY e.created_at, e.id`,
    [rows[0].id],
  );
  return { ...rows[0], events: events.rows };
}

export const inspectionsRouter = Router();

inspectionsRouter.get("/inspections", requireAuth, requireUser, async (req, res) => {
  const { rows } = await pool.query(`${select} WHERE $1 OR i.assigned_to = $2 ORDER BY i.due_at, i.code`, [req.role === "manager", req.userId]);
  res.json(rows);
});

inspectionsRouter.get("/inspections/:id", requireAuth, requireUser, async (req, res) => {
  res.json(await detail(req.params.id as string, req.userId!, req.role === "manager"));
});

inspectionsRouter.post("/inspections", requireAuth, requireUser, requireManager, jsonBody, async (req, res) => {
  const { assetId, assignedTo, dueAt, note } = parseBody(createBody, req.body);
  const client = await pool.connect();
  let id: string;
  try {
    await client.query("BEGIN");
    const tech = await client.query("SELECT 1 FROM users WHERE id = $1 AND role = 'technician'", [assignedTo]);
    if (!tech.rowCount) throw new AppError(422, "invalid_input", "Người nhận phải là kỹ thuật viên");
    const asset = await client.query("SELECT 1 FROM assets WHERE id = $1 AND active", [assetId]);
    if (!asset.rowCount) throw new AppError(422, "invalid_input", "Thiết bị không tồn tại hoặc đã ngưng dùng");
    // Khóa phải là câu riêng, nếu gộp thì max() có thể đọc snapshot cũ
    await client.query("SELECT pg_advisory_xact_lock(1500)");
    const max = await client.query("SELECT coalesce(max(substring(code from 2)::int), 0) AS n FROM inspections");
    const code = `P${String(max.rows[0].n + 1).padStart(3, "0")}`;
    const created = await client.query(
      `INSERT INTO inspections (code, asset_id, assigned_to, created_by, status, due_at, note)
       VALUES ($1,$2,$3,$4,'assigned',$5,$6) RETURNING id`,
      [code, assetId, assignedTo, req.userId, dueAt, note],
    );
    id = created.rows[0].id;
    await client.query("INSERT INTO inspection_events (inspection_id, actor_id, to_status) VALUES ($1,$2,'assigned')", [id, req.userId]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    if ((e as { constraint?: string }).constraint === "inspections_one_open_per_asset") {
      throw new AppError(409, "asset_has_open_inspection", "Thiết bị đang có phiếu chưa duyệt");
    }
    throw e;
  } finally {
    client.release();
  }
  res.status(201).json(await detail(id, req.userId!, true));
});
