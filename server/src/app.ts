import express from "express";
import { authRouter } from "./routes/auth.js";
import { errorHandler, notFound, requestId } from "./middleware/errors.js";

export function createApp() {
  const app = express();
  app.use(requestId);
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api", authRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
