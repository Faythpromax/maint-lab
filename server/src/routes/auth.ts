import { Router } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";

const loginBody = z.object({ email: z.string().min(1), password: z.string().min(1) });
// Băm giả để email lạ tốn thời gian như email thật
const dummyHash = await argon2.hash("không-có-ai-dùng-mật-khẩu-này");

export const authRouter = Router();

authRouter.post("/auth/login", async (req, res) => {
  const body = loginBody.safeParse(req.body);
  if (!body.success) {
    throw new AppError(422, "invalid_input", `Dữ liệu sai: ${[...new Set(body.error.issues.map((i) => i.path.join(".")))].join(", ")}`);
  }
  const { rows } = await pool.query("SELECT id, password_hash FROM users WHERE email = $1", [body.data.email.toLowerCase()]);
  const ok = await argon2.verify(rows[0]?.password_hash ?? dummyHash, body.data.password);
  if (!rows[0] || !ok) throw new AppError(401, "invalid_credentials", "Email hoặc mật khẩu không đúng");
  const accessToken = jwt.sign({}, config.jwtSecret, {
    algorithm: "HS256",
    subject: rows[0].id,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
  res.json({ accessToken });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const { rows } = await pool.query("SELECT id, email, display_name, role FROM users WHERE id = $1", [req.userId]);
  if (!rows[0]) throw new AppError(401, "unauthorized", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
  res.json({ id: rows[0].id, email: rows[0].email, name: rows[0].display_name, role: rows[0].role });
});
