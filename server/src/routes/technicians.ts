import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth, requireManager, requireUser } from "../middleware/auth.js";

export const techniciansRouter = Router();

techniciansRouter.get("/technicians", requireAuth, requireUser, requireManager, async (_req, res) => {
  const { rows } = await pool.query("SELECT id, display_name AS name, email FROM users WHERE role = 'technician' ORDER BY email");
  res.json(rows);
});
