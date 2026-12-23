import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DATABASE_URL_TEST: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(16),
  JWT_ISSUER: z.string().min(1),
  JWT_AUDIENCE: z.string().min(1),
  JWT_EXPIRES_IN: z.string().min(1).default("8h"),
  SEED_PASSWORD: z.string().min(1).optional(),
  UPLOAD_DIR: z.string().min(1).default("uploads"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Chỉ in tên biến, không in giá trị
  const names = [...new Set(parsed.error.issues.map((i) => i.path.join(".")))];
  console.error(`Cấu hình .env thiếu hoặc sai: ${names.join(", ")}`);
  process.exit(1);
}

const env = parsed.data;
// VITEST do vitest tự đặt, không phụ thuộc NODE_ENV của shell
const isTest = process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
if (isTest && !env.DATABASE_URL_TEST) {
  console.error("Thiếu DATABASE_URL_TEST: test không được chạy trên DB thật");
  process.exit(1);
}

if (isTest && env.DATABASE_URL_TEST === env.DATABASE_URL) {
  console.error("DATABASE_URL_TEST trùng DATABASE_URL: test không được chạy trên DB thật");
  process.exit(1);
}

export const config = {
  databaseUrl: isTest ? env.DATABASE_URL_TEST! : env.DATABASE_URL,
  jwtSecret: env.JWT_SECRET,
  jwtIssuer: env.JWT_ISSUER,
  jwtAudience: env.JWT_AUDIENCE,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  seedPassword: env.SEED_PASSWORD,
  // Tương đối với server/ (cha của src/ hoặc dist/), không theo cwd
  uploadDir: resolve(fileURLToPath(new URL("..", import.meta.url)), env.UPLOAD_DIR),
};
