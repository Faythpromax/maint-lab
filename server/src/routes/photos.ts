import { Router } from "express";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { requireAuth, requireUser } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";

export const photosRouter = Router();

photosRouter.get("/photos/:id/content", requireAuth, requireUser, async (req, res) => {
  const id = req.params.id as string;
  const { rows } = id.includes("\0")
    ? { rows: [] }
    : await pool.query(
      `SELECT p.storage_key, p.mime_type FROM photos p JOIN inspections i ON i.id = p.inspection_id
       WHERE p.id::text = $1 AND ($2 OR i.assigned_to = $3)`,
      [id, req.role === "manager", req.userId],
    );
  if (!rows[0]) throw new AppError(404, "not_found", "Không tìm thấy");
  res.set({ "Content-Type": rows[0].mime_type, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
  res.sendFile(rows[0].storage_key, { root: config.uploadDir, cacheControl: false, acceptRanges: false });
});
