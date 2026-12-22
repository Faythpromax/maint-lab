import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config.js";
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
