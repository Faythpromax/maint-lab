// Đọc và kiểm body JSON.
import express from "express";
import { z } from "zod";
import { AppError } from "./errors.js";

export const jsonBody = express.json({ limit: "1mb" });

// PostgreSQL không nhận ký tự NUL trong text
export const text = (max: number) => z.string().trim().max(max).refine((s) => !s.includes("\0"));

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (r.success) return r.data;
  const fields = [...new Set(r.error.issues.map((i) => i.path.join(".")))];
  throw new AppError(422, "invalid_input", `Dữ liệu sai: ${fields.filter(Boolean).join(", ") || "body"}`);
}
