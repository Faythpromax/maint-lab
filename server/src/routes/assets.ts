import { Router } from "express";
import { z } from "zod";
import { LIST_LIMIT, pool } from "../db/pool.js";
import { requireAuth, requireManager, requireUser } from "../middleware/auth.js";
import { jsonBody, parseBody, text } from "../middleware/body.js";
import { AppError } from "../middleware/errors.js";

const createBody = z.object({ code: text(50).min(1), name: text(200).min(1), location: text(200).default("") });
// Không dùng createBody.partial(): default("") của location sẽ xóa vị trí khi chỉ sửa tên
const patchBody = z.object({ name: text(200).min(1).optional(), location: text(200).optional() })
  .refine((b) => b.name !== undefined || b.location !== undefined);
const columns = "id, code, name, location, active";

export const assetsRouter = Router();

// Technician chỉ thấy thiết bị có trong phiếu giao cho mình
assetsRouter.get("/assets", requireAuth, requireUser, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${columns} FROM assets a
     WHERE $1 OR EXISTS (SELECT 1 FROM inspections i WHERE i.asset_id = a.id AND i.assigned_to = $2)
     ORDER BY code LIMIT ${LIST_LIMIT}`,
    [req.role === "manager", req.userId],
  );
  res.json(rows);
});

assetsRouter.post("/assets", requireAuth, requireUser, requireManager, jsonBody, async (req, res) => {
  const { code, name, location } = parseBody(createBody, req.body);
  try {
    const { rows } = await pool.query(`INSERT INTO assets (code, name, location) VALUES ($1,$2,$3) RETURNING ${columns}`, [code, name, location]);
    res.status(201).json(rows[0]);
  } catch (e) {
    const { constraint } = e as { constraint?: string };
    if (constraint === "assets_code_key" || constraint === "assets_code_lower_key") {
      throw new AppError(409, "duplicate", "Mã thiết bị đã tồn tại");
    }
    throw e;
  }
});

assetsRouter.patch("/assets/:id", requireAuth, requireUser, requireManager, jsonBody, async (req, res) => {
  const { name, location } = parseBody(patchBody, req.body);
  const id = req.params.id as string;
  // PostgreSQL không nhận NUL trong text
  const { rows } = id.includes("\0")
    ? { rows: [] }
    : await pool.query(
      `UPDATE assets SET name = coalesce($2, name), location = coalesce($3, location) WHERE id::text = $1 RETURNING ${columns}`,
      [id, name, location],
    );
  if (!rows[0]) throw new AppError(404, "not_found", "Không tìm thấy");
  res.json(rows[0]);
});
