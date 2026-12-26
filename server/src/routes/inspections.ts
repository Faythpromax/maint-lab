import { Router, type RequestHandler } from "express";
import multer from "multer";
import type pg from "pg";
import { z } from "zod";
import { LIST_LIMIT, pool } from "../db/pool.js";
import { requireAuth, requireManager, requireTechnician, requireUser } from "../middleware/auth.js";
import { jsonBody, parseBody, text } from "../middleware/body.js";
import { AppError } from "../middleware/errors.js";
import { checkState, ownInspection, runAction, sha256, transition } from "../services/actions.js";
import {
  checkImage, invalidImage, isoCreatedAt, MAX_PHOTO_BYTES, MAX_PHOTOS, photoJson, removeFile, saveFile,
} from "../services/photos.js";

const createBody = z.object({
  assetId: z.uuid(),
  assignedTo: z.uuid(),
  // Chặn trên: đổi sang UTC vượt năm 9999 thì ra "+010000-…", PostgreSQL không nhận
  dueAt: z.iso.datetime({ offset: true }).refine((s) => Date.parse(s) > Date.now() && Date.parse(s) < Date.UTC(9999, 11, 31))
    // PostgreSQL chỉ nhận offset tới ±15:59: đổi sang UTC
    .transform((s) => new Date(s).toISOString()),
  note: text(2000).default(""),
});

const listQuery = z.object({ assetId: z.uuid().optional() });

const commandBody = z.object({ expectedRevision: z.int().min(1), requestId: text(100).min(1) });
const submitBody = commandBody.extend({ note: text(2000).default("") });
const rejectBody = commandBody.extend({ reason: text(2000).min(1) });

// Trường multipart luôn là chuỗi; Number("") là 0 nên phải chặn chuỗi rỗng trước
const photoBody = z.object({
  requestId: text(100).min(1),
  brightness: z.string().trim().min(1).transform(Number).pipe(z.number().min(0).max(255)).optional(),
  analysisVersion: text(50).transform((s) => s || null).optional(),
});

const select = (extra = "") => `
  SELECT i.id, i.code, i.status, i.revision, i.due_at AS "dueAt", i.note, i.created_at AS "createdAt",
    (SELECT max(created_at) FROM inspection_events WHERE inspection_id = i.id AND to_status = 'submitted') AS "submittedAt",
    (SELECT max(created_at) FROM inspection_events WHERE inspection_id = i.id AND to_status = 'approved') AS "approvedAt",
    json_build_object('id', a.id, 'code', a.code, 'name', a.name, 'location', a.location) AS asset,
    json_build_object('id', u.id, 'name', u.display_name, 'email', u.email) AS assignee${extra}
  FROM inspections i
  JOIN assets a ON a.id = i.asset_id
  JOIN users u ON u.id = i.assigned_to`;

// Một câu duy nhất để events, photos không lệch revision
const history = `,
    (SELECT coalesce(json_agg(json_build_object('id', e.id, 'from', e.from_status, 'to', e.to_status, 'reason', e.reason,
        'actor', json_build_object('id', eu.id, 'name', eu.display_name, 'email', eu.email), 'createdAt', e.created_at)
        ORDER BY e.created_at, e.id), '[]')
      FROM inspection_events e JOIN users eu ON eu.id = e.actor_id WHERE e.inspection_id = i.id) AS events,
    (SELECT coalesce(json_agg(${photoJson} ORDER BY p.created_at DESC, p.id), '[]')
      FROM photos p JOIN users pu ON pu.id = p.created_by WHERE p.inspection_id = i.id) AS photos`;

// Phiếu người khác và id không tồn tại cùng trả 404
async function detail(id: string, userId: string, isManager: boolean, db: pg.Pool | pg.PoolClient = pool) {
  // PostgreSQL không nhận NUL trong text
  if (id.includes("\0")) throw new AppError(404, "not_found", "Không tìm thấy");
  const { rows } = await db.query(`${select(history)} WHERE i.id::text = $1 AND ($2 OR i.assigned_to = $3)`, [id, isManager, userId]);
  if (!rows[0]) throw new AppError(404, "not_found", "Không tìm thấy");
  return { ...rows[0], events: rows[0].events.map(isoCreatedAt), photos: rows[0].photos.map(isoCreatedAt) };
}

// Giới hạn ảnh và điều kiện nộp chỉ tính ảnh tải sau lần trả lại gần nhất (ADR 0009).
// So ngay trong SQL: qua JS thì mất microsecond
async function countPhotos(client: pg.PoolClient, inspectionId: string): Promise<number> {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM photos WHERE inspection_id = $1 AND created_at > coalesce(
       (SELECT max(created_at) FROM inspection_events WHERE inspection_id = $1 AND from_status = 'submitted' AND to_status = 'in_progress'),
       '-infinity')`,
    [inspectionId],
  );
  return rows[0].n;
}

// Chặn id lạ và người không được giao trước khi đọc body; runAction kiểm lại sau khi khóa
const requireInspection: RequestHandler = async (req, _res, next) => {
  await ownInspection(pool, req.params.id as string, req.role === "manager" ? null : req.userId!);
  next();
};

const multipart = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 3 } }).single("file");
// Gồm cả lỗi busboy khi multipart hỏng (không phải MulterError)
const receiveFile: RequestHandler = (req, res, next) =>
  multipart(req, res, (err?: unknown) => {
    if (!err) return next();
    next((err as { code?: string }).code === "LIMIT_FILE_SIZE" ? new AppError(413, "payload_too_large", "Ảnh quá 5 MiB") : invalidImage());
  });

export const inspectionsRouter = Router();

inspectionsRouter.get("/inspections", requireAuth, requireUser, async (req, res) => {
  const { assetId = null } = parseBody(listQuery, req.query);
  const { rows } = await pool.query(
    `${select()} WHERE ($1 OR i.assigned_to = $2) AND ($3::uuid IS NULL OR i.asset_id = $3)
     ORDER BY (i.status = 'approved'), i.due_at, i.id LIMIT ${LIST_LIMIT}`,
    [req.role === "manager", req.userId, assetId],
  );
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

const writeGuards = [requireAuth, requireUser, requireTechnician, requireInspection];
const managerGuards = [requireAuth, requireUser, requireManager, requireInspection];

inspectionsRouter.post("/inspections/:id/start", ...writeGuards, jsonBody, async (req, res) => {
  const { expectedRevision, requestId } = parseBody(commandBody, req.body);
  const userId = req.userId!;
  const result = await runAction(
    { userId, action: "start", requestId, inspectionId: req.params.id as string, payload: [expectedRevision], status: 200 },
    async (client, inspection) => {
      checkState(inspection, expectedRevision, "assigned", "Phiếu không ở trạng thái chờ bắt đầu");
      await transition(client, inspection, userId, requestId, "in_progress");
      return detail(inspection.id, userId, false, client);
    },
  );
  res.json(result);
});

inspectionsRouter.post("/inspections/:id/submit", ...writeGuards, jsonBody, async (req, res) => {
  const { expectedRevision, requestId, note } = parseBody(submitBody, req.body);
  const userId = req.userId!;
  const result = await runAction(
    { userId, action: "submit", requestId, inspectionId: req.params.id as string, payload: [expectedRevision, note], status: 200 },
    async (client, inspection) => {
      checkState(inspection, expectedRevision, "in_progress", "Phiếu không ở trạng thái đang thực hiện");
      if (!(await countPhotos(client, inspection.id))) throw new AppError(422, "photo_required", "Cần tải ảnh trước khi nộp");
      await transition(client, inspection, userId, requestId, "submitted", note || null);
      return detail(inspection.id, userId, false, client);
    },
  );
  res.json(result);
});

inspectionsRouter.post("/inspections/:id/approve", ...managerGuards, jsonBody, async (req, res) => {
  const { expectedRevision, requestId } = parseBody(commandBody, req.body);
  const userId = req.userId!;
  const result = await runAction(
    { userId, action: "approve", requestId, inspectionId: req.params.id as string, payload: [expectedRevision], status: 200, asManager: true },
    async (client, inspection) => {
      checkState(inspection, expectedRevision, "submitted", "Phiếu không ở trạng thái chờ duyệt");
      await transition(client, inspection, userId, requestId, "approved");
      return detail(inspection.id, userId, true, client);
    },
  );
  res.json(result);
});

inspectionsRouter.post("/inspections/:id/reject", ...managerGuards, jsonBody, async (req, res) => {
  const { expectedRevision, requestId, reason } = parseBody(rejectBody, req.body);
  const userId = req.userId!;
  const result = await runAction(
    { userId, action: "reject", requestId, inspectionId: req.params.id as string, payload: [expectedRevision, reason], status: 200, asManager: true },
    async (client, inspection) => {
      checkState(inspection, expectedRevision, "submitted", "Phiếu không ở trạng thái chờ duyệt");
      await transition(client, inspection, userId, requestId, "in_progress", reason);
      return detail(inspection.id, userId, true, client);
    },
  );
  res.json(result);
});

inspectionsRouter.post("/inspections/:id/photos", ...writeGuards, receiveFile, async (req, res) => {
  const { requestId, brightness = null, analysisVersion = null } = parseBody(photoBody, req.body);
  const file = req.file;
  if (!file) throw invalidImage();
  // Giải mã trước transaction: không giữ khóa phiếu lúc tốn CPU
  const { width, height } = await checkImage(file.buffer, file.mimetype);
  const userId = req.userId!;
  let key: string | undefined;
  const result = await runAction(
    {
      userId, action: "photo", requestId, inspectionId: req.params.id as string, status: 201,
      payload: [sha256(file.buffer), file.mimetype, brightness, analysisVersion],
    },
    async (client, inspection) => {
      if (inspection.status !== "in_progress") throw new AppError(409, "invalid_state", "Chỉ tải ảnh khi phiếu đang thực hiện");
      if ((await countPhotos(client, inspection.id)) >= MAX_PHOTOS) throw new AppError(422, "too_many_photos", `Mỗi lượt nộp tối đa ${MAX_PHOTOS} ảnh`);
      key = await saveFile(file.buffer);
      const inserted = await client.query(
        `INSERT INTO photos (inspection_id, storage_key, mime_type, size_bytes, width, height, brightness, analysis_version, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp()) RETURNING id`,
        [inspection.id, key, file.mimetype, file.size, width, height, brightness, analysisVersion, userId],
      );
      const photo = await client.query(`SELECT ${photoJson} AS photo FROM photos p JOIN users pu ON pu.id = p.created_by WHERE p.id = $1`, [inserted.rows[0].id]);
      const updated = await client.query("UPDATE inspections SET revision = revision + 1 WHERE id = $1 RETURNING revision", [inspection.id]);
      return { photo: isoCreatedAt(photo.rows[0].photo), revision: updated.rows[0].revision };
    },
    async () => key && removeFile(key),
  );
  res.status(201).json(result);
});
