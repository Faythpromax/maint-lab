import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { pool } from "../db/pool.js";
import { AppError } from "./errors.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  if (!m) return next(new AppError(401, "unauthorized", "Chưa đăng nhập"));
  try {
    const p = jwt.verify(m[1], config.jwtSecret, {
      algorithms: ["HS256"],
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });
    if (typeof p === "string" || typeof p.sub !== "string") throw new Error("sub");
    req.userId = p.sub;
    next();
  } catch {
    next(new AppError(401, "unauthorized", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"));
  }
};

// Chạy sau requireAuth. Vai trò luôn đọc từ DB; `id::text` để `sub` không phải UUID ra 401 thay vì 500
export const requireUser: RequestHandler = async (req, _res, next) => {
  const { rows } = await pool.query("SELECT role FROM users WHERE id::text = $1", [req.userId]);
  if (!rows[0]) throw new AppError(401, "unauthorized", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn");
  req.role = rows[0].role;
  next();
};

// Chạy sau requireUser
export const requireTechnician: RequestHandler = (req, _res, next) =>
  next(req.role === "technician" ? undefined : new AppError(403, "forbidden", "Bạn không có quyền thực hiện thao tác này"));

// Chạy sau requireUser
export const requireManager: RequestHandler = (req, _res, next) =>
  next(req.role === "manager" ? undefined : new AppError(403, "forbidden", "Bạn không có quyền thực hiện thao tác này"));
