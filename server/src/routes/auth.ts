import { Router } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";

const loginBody = z.object({ email: z.string().min(1).max(254), password: z.string().min(1) });
// Băm giả để email lạ tốn thời gian như email thật
const dummyHash = await argon2.hash("không-có-ai-dùng-mật-khẩu-này");

// shortcut: đếm trong bộ nhớ, mất khi khởi động lại; chạy nhiều tiến trình thì chuyển vào DB
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;
const attempts = new Map<string, { count: number; until: number }>();

// Tính lượt trước khi kiểm mật khẩu để request song song không lọt; đăng nhập đúng thì xóa
function countAttempt(email: string) {
  const now = Date.now();
  for (const [key, a] of attempts) if (a.until <= now) attempts.delete(key);
  const a = attempts.get(email) ?? { count: 0, until: now + WINDOW_MS };
  if (a.count >= MAX_FAILURES) {
    const minutes = Math.ceil((a.until - now) / 60_000);
    throw new AppError(429, "too_many_attempts", `Đăng nhập sai quá nhiều lần. Thử lại sau ${minutes} phút.`);
  }
  a.count++;
  attempts.set(email, a);
}

export const authRouter = Router();

authRouter.post("/auth/login", async (req, res) => {
  const body = loginBody.safeParse(req.body);
  if (!body.success) {
    throw new AppError(422, "invalid_input", `Dữ liệu sai: ${[...new Set(body.error.issues.map((i) => i.path.join(".")))].join(", ")}`);
  }
  const email = body.data.email.toLowerCase();
  countAttempt(email);
  const { rows } = await pool.query("SELECT id, password_hash FROM users WHERE email = $1", [email]);
  const ok = await argon2.verify(rows[0]?.password_hash ?? dummyHash, body.data.password);
  if (!rows[0] || !ok) throw new AppError(401, "invalid_credentials", "Email hoặc mật khẩu không đúng");
  attempts.delete(email);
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
