import type { ErrorRequestHandler, RequestHandler } from "express";
import { randomUUID } from "node:crypto";

export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

declare module "express-serve-static-core" {
  interface Request { requestId: string; userId?: string; role?: "manager" | "technician" }
}

export const requestId: RequestHandler = (req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
};

export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, "not_found", "Không tìm thấy"));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500, code = "internal_error", message = "Lỗi máy chủ";
  if (err instanceof AppError) ({ status, code, message } = err);
  // Đường dẫn mã hóa % sai: router ném URIError
  else if (err instanceof URIError) { status = 404; code = "not_found"; message = "Không tìm thấy"; }
  else if (err?.type === "entity.too.large") { status = 413; code = "payload_too_large"; message = "Nội dung gửi lên quá lớn"; }
  else if (err instanceof SyntaxError && "status" in err) { status = 422; code = "invalid_body"; message = "Nội dung gửi lên không đọc được"; }
  else console.error(req.requestId, err instanceof Error ? err.message : "lỗi không rõ");
  // type(): route có thể đã đặt Content-Type của ảnh
  res.status(status).type("json").json({ code, message, requestId: req.requestId });
};
