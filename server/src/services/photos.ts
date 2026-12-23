// Kiểm ảnh, lưu file vào UPLOAD_DIR và dạng JSON của ảnh trả cho client.
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS = 20;

const magic: Record<string, Buffer> = {
  "image/jpeg": Buffer.from([0xff, 0xd8, 0xff]),
  "image/png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
};

export const invalidImage = () => new AppError(422, "invalid_input", "Cần đúng một ảnh JPEG hoặc PNG đọc được và đúng các trường");

export async function checkImage(data: Buffer, mimeType: string): Promise<{ width: number; height: number }> {
  // Kiểm magic trước: sharp còn đọc được GIF, WebP, SVG
  const head = magic[mimeType];
  if (!head || !data.subarray(0, head.length).equals(head)) throw invalidImage();
  try {
    const image = sharp(data, { limitInputPixels: 64_000_000 });
    // stats() giải mã hết điểm ảnh; metadata() chỉ đọc phần đầu nên không bắt được ảnh cụt
    await image.stats();
    // autoOrient: kích thước sau khi xoay theo EXIF
    return (await image.metadata()).autoOrient;
  } catch {
    throw invalidImage();
  }
}

export async function saveFile(data: Buffer): Promise<string> {
  const key = randomUUID();
  await mkdir(config.uploadDir, { recursive: true });
  try {
    await writeFile(join(config.uploadDir, key), data, { flag: "wx" });
  } catch (e) {
    await removeFile(key);
    throw e;
  }
  return key;
}

export const removeFile = (key: string) => rm(join(config.uploadDir, key), { force: true });

// Dùng với `photos p JOIN users pu`
export const photoJson = `json_build_object('id', p.id, 'mimeType', p.mime_type, 'size', p.size_bytes,
  'brightness', p.brightness, 'analysisVersion', p.analysis_version, 'createdAt', p.created_at,
  'uploader', json_build_object('id', pu.id, 'name', pu.display_name, 'email', pu.email))`;

// json của PostgreSQL trả "+00:00" kèm microsecond: đổi cho khớp các trường khác
export const isoCreatedAt = <T extends { createdAt: string }>(x: T): T => ({ ...x, createdAt: new Date(x.createdAt).toISOString() });
