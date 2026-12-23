import pg from "pg";
import { config } from "../config.js";

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
// Không có listener thì lỗi ở kết nối rảnh làm sập tiến trình
pool.on("error", (e) => console.error("Lỗi pool DB:", e.message));
