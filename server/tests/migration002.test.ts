import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { resetDb } from "./db.js";

beforeAll(resetDb);
afterAll(() => pool.end());

describe("REQ-36: ràng buộc migration 002", () => {
  it("event không sửa, không xóa được", async () => {
    await expect(pool.query("UPDATE inspection_events SET reason = 'x'")).rejects.toThrow(/inspection_events/);
    await expect(pool.query("DELETE FROM inspection_events")).rejects.toThrow(/inspection_events/);
  });
  it("revision 0 bị từ chối", async () => {
    await expect(pool.query("UPDATE inspections SET revision = 0")).rejects.toThrow(/inspections_revision_check/);
  });
  it("brightness ngoài 0–255 bị từ chối, biên thì nhận", async () => {
    const insert = (b: number | null) =>
      pool.query(
        `INSERT INTO photos (inspection_id, storage_key, mime_type, size_bytes, brightness, created_by)
         SELECT id, gen_random_uuid()::text, 'image/png', 1, $1, assigned_to FROM inspections LIMIT 1`,
        [b],
      );
    for (const b of [256, -1]) await expect(insert(b)).rejects.toThrow(/photos_brightness_check/);
    for (const b of [0, 255, null]) await expect(insert(b)).resolves.toBeTruthy();
  });
});
