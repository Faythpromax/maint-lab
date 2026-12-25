---
title: 'MLB-15 Sub-issue B (lượt 1): lệnh start và upload/đọc ảnh'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '19d5bfe45daaee668f8b3374d20c92e0c212af67'
route: full
route_source: auto
risk: high
review: thorough
review_source: pinned
lenses_ran: ['blind-hunter', 'edge-case-hunter', 'verification-gap', 'intent-alignment']
review_loop_iteration: 0
context: ['docs/decisions/0006-backend-express-postgres.md', 'docs/decisions/0008-idempotency-va-luu-anh.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** API chưa cho kỹ thuật viên bắt đầu phiếu, chưa nhận và trả ảnh, nên submit (lượt 2) chưa làm được.

**Approach:** Thêm `POST /api/inspections/:id/start`, `POST /api/inspections/:id/photos`, `GET /api/photos/:id/content`; chi tiết phiếu trả thêm ảnh. Theo ADR 0008. Test viết và thấy fail trước. Thành công: `npm test` xanh, gồm mọi dòng ma trận.

## Boundaries & Constraints

**Always:** INV-1 quyền kiểm ở server. Mỗi lệnh ghi một transaction, khóa dòng phiếu, cùng commit dữ liệu, `action_receipts` và event (REQ-46). Kiểm quyền trước khi multer đọc file. SQL có tham số. Thư viện mới duy nhất: `sharp`, để giải mã ảnh (người dùng chốt 24/12, theo checklist R05). Không sửa `001`, `002`. Không lộ `storage_key` hay đường dẫn file.

**Never:** submit/approve/reject; `PATCH /api/assets/:id`; `LIMIT`/phân trang; README, `docs/api.md`; `web/`; HTTPS; sửa, nén hay resize ảnh đã tải lên (lưu đúng byte nhận được); event khi upload.

**Hợp đồng**

| Route | Gửi | Trả |
|---|---|---|
| `POST /api/inspections/:id/start` | `{expectedRevision: int ≥1, requestId: chuỗi 1–100}` | 200, chi tiết phiếu |
| `POST /api/inspections/:id/photos` | multipart: đúng 1 file ở `file`; `requestId`; `brightness?` (0–255); `analysisVersion?` (≤50) | 201 `{photo, revision}` |
| `GET /api/photos/:id/content` | | byte ảnh, `Content-Type` từ DB, `nosniff`, `Cache-Control: private, no-store` |

`photo` = `{id, mimeType, size, brightness, analysisVersion, createdAt, uploader: {id, name, email}}`. Chi tiết phiếu thêm `photos: photo[]`, mới nhất trước.

**Thứ tự kiểm lệnh ghi:** 401 → 403 (manager) → 404 (không được giao) → 413/422 → khóa phiếu → `requestId` đã có thì trả kết quả cũ → 409 revision → 409 trạng thái → giới hạn 20 ảnh.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-44 | Chưa đăng nhập | 3 route, không token | 401 | `unauthorized` |
| REQ-82 | Manager ghi thay | start, upload | 403 | `forbidden` |
| REQ-29 | Phiếu không được giao | start, upload bởi tech khác; id lạ hoặc sai định dạng | 404 | `not_found` |
| REQ-16 | Bắt đầu | Phiếu `assigned`, đúng revision | `in_progress`, revision +1, đúng 1 event có `request_id` | |
| REQ-73 | Revision lệch | `requestId` mới | 409, không ghi | `revision_mismatch` |
| INV-7 | Sai trạng thái | start phiếu không `assigned`, đúng revision | 409 | `invalid_state` |
| REQ-32 | Gửi lặp | Cùng `requestId`, cùng nội dung, tuần tự hoặc đồng thời | Cùng kết quả; 1 event/1 ảnh | |
| REQ-32 | Dùng lại `requestId` | Nội dung hoặc phiếu khác | 409, không ghi | `request_id_reused` |
| REQ-64 | Body sai | Thiếu/sai `expectedRevision`, `requestId`, `brightness` (gồm chuỗi rỗng) | 422 | `invalid_input` |
| REQ-67 | Upload đúng | JPEG hoặc PNG, phiếu `in_progress` | 201, lưu số đo, `width`, `height`, revision +1, không event | |
| REQ-69 | Sai trạng thái | upload khi không `in_progress` | 409, không lưu file | `invalid_state` |
| REQ-20 | Dung lượng | đúng 5 MiB / 5 MiB + 1 byte | 201 / 413 | `payload_too_large` |
| REQ-76 | File sai | GIF, chữ đổi đuôi `.jpg`, MIME không khớp magic, rỗng, thiếu file, 2 file, sai tên trường, không phải multipart, ảnh cụt hoặc hỏng dù đúng phần đầu, quá 64 triệu điểm ảnh | 422 | `invalid_input` |
| REQ-25 | Gửi lại sau khi đã đổi trạng thái | Upload lặp, phiếu nay `submitted` | 201 kết quả cũ | |
| REQ-20 | Quá số ảnh | Ảnh thứ 21 | 422 | `too_many_photos` |
| REQ-66 | Đọc ảnh | Manager, người được giao / tech khác, id lạ | 200 đúng byte / 404 | `not_found` |
| REQ-37 | Ảnh trong chi tiết | Phiếu 2 ảnh | Mới nhất trước, không có `storage_key` | |

</frozen-after-approval>

## Code Map

- `server/src/routes/inspections.ts` -- `select`, `detail()` (2 truy vấn: gộp thành 1 câu, `events`/`photos` bằng `json_agg`, để không lệch `revision`; nhận thêm client để lệnh ghi dựng kết quả ngay trong transaction); mẫu transaction ở `POST /inspections`.
- `server/src/app.ts` -- router mới gắn trước `jsonBody`; route POST tự gắn parser sau kiểm quyền.
- `server/src/middleware/auth.ts` -- `requireAuth`, `requireUser`; chưa có `requireTechnician`.
- `server/src/middleware/body.ts` -- `parseBody`, `text(max)`, `jsonBody`.
- `server/src/middleware/errors.ts` -- chưa xử lý `MulterError`.
- `server/src/config.ts` -- zod env; thêm `UPLOAD_DIR` (mặc định `uploads`, tương đối với `server/` theo `import.meta.url`, không theo cwd).
- `server/migrations/001_init.sql` -- `photos`, `action_receipts` (PK `user_id, action, request_id`), `inspection_events.request_id`; không cần migration mới.
- `server/package.json` -- thêm dependency `sharp`; `photos.width`, `height` đã có cột trong `001`.
- `server/tests/db.ts` -- `resetDb()`, `bearers()`, `userId()`.
- `server/tests/inspections.test.ts` -- kiểm đúng tập khóa của danh sách và của event; danh sách không thêm `photos`.
- `.gitignore` ở gốc repo (không có `server/.gitignore`).

## Tasks & Acceptance

**Execution:**
- [x] `server/package.json`, `package-lock.json` -- `npm install sharp`, trước khi viết test (test tạo ảnh thật bằng `sharp`).
- [x] `server/tests/start.test.ts`, `photos.test.ts` -- mỗi dòng ma trận một test, `UPLOAD_DIR` là thư mục tạm; chạy, ghi kết quả đỏ vào Implementation Notes.
- [x] `server/src/config.ts`, `.env.example`, `.gitignore` -- `UPLOAD_DIR`; thêm `server/uploads/` vào `.gitignore` gốc.
- [x] `server/src/services/actions.ts` -- hàm dùng chung: transaction, khóa phiếu (`FOR UPDATE`), kiểm chủ, đọc/ghi `action_receipts` (`payload_hash` SHA-256).
- [x] `server/src/services/photos.ts` -- magic bytes JPEG/PNG, giải mã toàn bộ bằng `sharp` lấy `width`/`height`, ghi file tên UUID, xóa file nếu transaction hỏng.
- [x] `server/src/routes/inspections.ts`, `photos.ts`, `app.ts`, `middleware/auth.ts`, `errors.ts` -- 3 route, `requireTechnician`, `MulterError` → 413/422, chi tiết có `photos`.
- [x] `docs/decisions/0008-*.md` -- đổi trạng thái sang "đang áp dụng".
- [x] `docs/handoff.md`, `AGENTS.md` -- trạng thái, cấu trúc `server/`.

**Acceptance Criteria:**
- INV-1: WHEN `npm run build` và `npm test` chạy, the system shall thoát mã 0.
- REQ-25: IF transaction của upload hỏng, THEN the server shall không để lại dòng `photos` hay file.

## Implementation Notes

- Test trước (24/12): 24 test mới đỏ (route chưa có, trả 404), 44 xanh (43 cũ + 1 test mong 404). Sau khi viết route: 68/68, `npm run build` exit 0.
- `MulterError`/lỗi busboy đổi thành 413/422 ngay trong `routes/inspections.ts`, nên `errors.ts` không đổi.

## Plan Change Log

## Review Triage Log

Lượt 1 (24/12): 0 high, 6 medium, 16 low, 4 false, 0 maybe-false. BH = blind hunter, EC = edge case, VG = verification gap, IA = intent alignment.

| Nguồn: phát hiện | Mức | Xử lý | Bằng chứng / việc đã làm |
|---|---|---|---|
| BH1: phiếu đủ 20 ảnh bị trả lại thì không nộp lại được | medium | defer | Đúng khi có reject (lượt 2); intent chốt 20 ảnh/phiếu |
| BH2: `Range`/`If-Match` sai thành 500 | low | patch | `acceptRanges: false`; phần `If-Match` 412 bỏ qua (không client nào gửi, cần thêm nhánh) |
| BH3: lỗi multer luôn báo sai định dạng ảnh | low | patch | Đổi thông điệp; mã 422 giữ theo plan |
| BH4: `ROLLBACK` lỗi trả kết nối bẩn về pool | false | reject | pg-pool `_release` bỏ client không còn `_queryable` |
| BH5: width/height ngược khi có EXIF xoay | low | patch | `metadata().autoOrient` |
| BH6a: `analysisVersion` rỗng lưu `""` | low | patch | Lưu null |
| BH6b: `brightness` nhận `0x10`, `1e2` | low | reject | Giá trị số vẫn đúng; cần thêm regex, client của mình không gửi |
| BH7: giải mã ảnh trước khi biết sẽ 409 | low | reject | Đúng thứ tự intent (413/422 trước 409); giới hạn đồng thời đã ghi ở handoff |
| BH8a: hai start đồng thời khác requestId chưa test | medium | patch | Thêm test |
| BH8b: upload đồng thời với đổi trạng thái chưa test | low | reject | Chưa có lệnh nào rời `in_progress` (lượt 2) |
| BH8c: cùng requestId giữa start và photo chưa test | medium | patch | Chung test VG3 |
| BH8d: nhánh `COMMIT` lỗi chưa test | medium | patch | Chung VG5 |
| BH9: gửi lại trả snapshot cũ, không cảnh báo | low | patch | Thêm một dòng ADR 0008 |
| BH10: UUID viết hoa thành 404, không dùng index | low | reject | Mẫu có sẵn ở `detail()`; API trả chữ thường |
| EC1: `Range`/`If-Match` | low | patch | Chung BH2 |
| EC2: mất kết nối DB lúc client đang mượn làm sập process | low | reject | Đúng theo pg-pool, nhưng cửa sổ chỉ giữa hai câu lệnh; cần thêm handler |
| EC3: EXIF | low | patch | Chung BH5 |
| EC4: `analysisVersion` rỗng | low | patch | Chung BH6a |
| EC5: `COMMIT` lỗi để lại file | medium | patch | Xóa file khi server báo `ERROR`; giữ khi không rõ kết quả (ghi ADR) |
| VG1: không test nào bắt lỗi kiểm quyền sau khi đọc body | medium | patch | Thêm test |
| VG2: thứ tự revision trước trạng thái chưa test | low | patch | Thêm test |
| VG3: phạm vi khóa idempotency chưa test | medium | patch | Thêm test |
| VG4: `analysisVersion` trong payload chưa test | low | patch | Thêm test |
| VG5: nhánh dọn file chưa test | medium | patch | Thêm test |
| VG6: `UPLOAD_DIR` tương đối chưa test | low | patch | `tests/config.test.ts` |
| VG khác: AC "không để lại file" khi `COMMIT` lỗi | medium | patch | Chung EC5 |
| IA1: AC REQ-25 hẹp hơn chữ | medium | patch | Chung EC5 |
| IA2: `requestId` bị trim | false | reject | `text()` của codebase trim mọi chuỗi; không gây hỏng |
| IA3: dùng lại requestId giữa hai action được chấp nhận | false | reject | Đúng ADR 0008 mục 2; đã thêm test |
| IA4: `sendFile` còn trả 206, ETag | low | patch | Chung BH2 |
| IA5: ADR 0008 là file mới trong diff | false | reject | Không phải lỗi code |

## Design Notes

- `json_agg` trả `createdAt` dạng `+00:00` có microsecond: đổi về `toISOString()` cho khớp các trường khác.
- Mọi lỗi từ middleware multer trừ `LIMIT_FILE_SIZE` (413) đều là 422, kể cả lỗi busboy khi multipart hỏng (không phải `MulterError`).
- Gửi file bằng `res.sendFile(key, { root: UPLOAD_DIR })`, để thư mục cha có dấu chấm không thành 404.
- Test đặt `UPLOAD_DIR` bằng `vi.hoisted`, vì `config` đọc env lúc import.
- Kiểm magic bytes trước (`sharp` cũng đọc GIF, WebP, SVG), rồi `sharp(buf, { limitInputPixels: 64_000_000 }).stats()` để giải mã hết điểm ảnh; `metadata()` chỉ đọc phần đầu nên không đủ. Lỗi giải mã → 422. Giữ `failOn` mặc định `warning`.
- Giải mã trước transaction, không giữ khóa phiếu lúc tốn CPU.
- Test biên 5 MiB dùng ảnh thật được đệm thêm cho đủ dung lượng và vẫn giải mã được.
- Kiểm chủ phiếu hai lần: trước multer (không cho người lạ đẩy file) và trong transaction sau khi khóa.
- Kiểm trạng thái sau `action_receipts`, để gửi lại không bị 409 khi phiếu đã đi tiếp.
- Cùng `requestId` đồng thời trên hai phiếu khác nhau: PK báo `23505`, đổi thành `request_id_reused`.
- Event của action ghi `created_at = clock_timestamp()`; `now()` là giờ bắt đầu transaction, sai thứ tự khi phải chờ khóa.
- `multer`: `memoryStorage`, `limits {fileSize: 5 MiB, files: 1, fields: 3}`; test hai biên dung lượng.

## Verification

**Commands (trong `server/`):**
- `npm test` -- trước khi viết route: test mới fail; sau đó xanh hết.
- `npm run build` -- exit 0.
