import "dotenv/config";
import express from "express";
const app = express();
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.listen(3000, "127.0.0.1");