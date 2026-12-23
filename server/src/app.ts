import express from "express";
import { assetsRouter } from "./routes/assets.js";
import { authRouter } from "./routes/auth.js";
import { inspectionsRouter } from "./routes/inspections.js";
import { photosRouter } from "./routes/photos.js";
import { techniciansRouter } from "./routes/technicians.js";
import { jsonBody } from "./middleware/body.js";
import { errorHandler, notFound, requestId } from "./middleware/errors.js";

export function createApp() {
  const app = express();
  app.use(requestId);
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  // Đứng trước jsonBody: các route này kiểm 401/403 rồi mới đọc body
  app.use("/api", assetsRouter, inspectionsRouter, photosRouter, techniciansRouter);
  app.use(jsonBody);
  app.use("/api", authRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
