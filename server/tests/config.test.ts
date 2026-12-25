import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";

// Không đọc .env: kiểm đúng giá trị mặc định
vi.mock("dotenv/config", () => ({}));

it("UPLOAD_DIR mặc định là server/uploads, không theo cwd", async () => {
  vi.stubEnv("UPLOAD_DIR", undefined);
  for (const [k, v] of Object.entries({ DATABASE_URL: "a", DATABASE_URL_TEST: "b", JWT_SECRET: "x".repeat(16), JWT_ISSUER: "i", JWT_AUDIENCE: "a" })) vi.stubEnv(k, v);
  vi.spyOn(process, "cwd").mockReturnValue(tmpdir());
  const { config } = await import("../src/config.js");
  expect(config.uploadDir).toBe(resolve(fileURLToPath(new URL("../uploads", import.meta.url))));
});
