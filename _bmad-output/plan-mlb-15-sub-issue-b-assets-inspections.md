---
title: 'MLB-15 Sub-issue B (phần 1): API thiết bị và phiếu (đọc, tạo) + migration 002'
type: feature
ticket: ''
created: '2026-12-23'
status: built
baseline_revision: '02ea8aaf316d6dc73a7a42f218aa1cdcf58a3a19'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: ['docs/decisions/0006-backend-express-postgres.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `server/` mới có đăng nhập; chưa app nào đọc hay tạo được thiết bị và phiếu qua API, và schema còn thiếu ràng buộc.

**Approach:** Thêm `GET/POST /api/assets`, `GET/POST /api/inspections`, `GET /api/inspections/:id`, `GET /api/technicians` và `migrations/002`. Viết test, chạy thấy fail, rồi mới viết route. Thành công: `npm test` xanh, gồm mọi dòng ma trận.

## Boundaries & Constraints

**Always:** INV-1 quyền kiểm ở server, vai trò đọc từ DB, không tin id/role trong body. Tạo phiếu và event trong cùng một transaction (REQ-46). Event chỉ thêm (REQ-36). Thời gian UTC. SQL có tham số. Thân lỗi `code`, `message`, `requestId`. Không thêm thư viện. Không sửa `001_init.sql`. `POST /api/inspections` nhận `assignedTo` là UUID kỹ thuật viên; `GET /api/technicians` chỉ cho manager. Ghi chú lúc giao lưu ở `inspections.note`. Vị trí thiết bị tùy chọn, thiếu thì lưu `''`. `db/pool.ts` có `pool.on("error")` chỉ ghi log.

**Never:** 4 action start/submit/approve/reject; ảnh; `PATCH /api/assets/:id`; phân trang, lọc phía server; đụng `web/`; kiểm định dạng `JWT_*`; sửa README; reset DB ngoài `DATABASE_URL_TEST`.

**Hợp đồng** (danh sách trả mảng trần; user chỉ gồm `{id, name, email}`, không bao giờ `SELECT *` từ `users`):

| Route | Gửi | Trả |
|---|---|---|
| `GET /api/assets` | | mảng `Asset` = `{id, code, name, location, active}` |
| `POST /api/assets` | `{code, name, location?}` | 201 `Asset` |
| `GET /api/technicians` | | mảng user |
| `GET /api/inspections` | | mảng `Inspection` = `{id, code, status, revision, dueAt, note, createdAt, asset: {id, code, name, location}, assignee: user}` |
| `GET /api/inspections/:id` | | `Inspection` + `events: [{id, from, to, reason, actor: user, createdAt}]` |
| `POST /api/inspections` | `{assetId, assignedTo, dueAt, note?}` | 201, cùng shape với chi tiết |

**Kiểm dữ liệu:** chuỗi được `trim()` trước khi kiểm; `code` 1–50, `name` 1–200, `location` ≤ 200, `note` ≤ 2000 ký tự. `dueAt` là `z.iso.datetime({offset: true})` (bắt buộc có `Z` hoặc múi giờ) và ở tương lai. `assetId`, `assignedTo` là `z.uuid()`, sai thì 422. `:id` so bằng `id::text`, sai định dạng thì 404.

**Thứ tự kiểm:** 401 → 403 → 422 → 409.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-44 | Chưa đăng nhập | Cả 6 route, không token / user không tồn tại / `sub` không phải UUID | 401 | `unauthorized` |
| REQ-01 | Tạo thiết bị | Manager, body hợp lệ | 201 `{id, code, name, location, active}` | |
| REQ-05 | Sai vai trò | Technician `POST` assets hoặc inspections | 403, DB không đổi | `forbidden` |
| REQ-02 | Mã trùng | `tb-001` khi đã có `TB-001` | 409 | `duplicate` |
| REQ-01 | Không có vị trí | Manager gửi `code`, `name` | 201, `location` `''` | |
| REQ-01 | Dữ liệu sai | Thiếu, rỗng hoặc toàn khoảng trắng `code`, `name`; quá độ dài | 422 | `invalid_input` |
| REQ-72 | Danh sách thiết bị | Manager / tech-a | Tất cả / chỉ thiết bị trong phiếu giao cho tech-a | |
| REQ-11 | Danh sách phiếu | Manager / tech-a / tech-b | Tất cả / chỉ phiếu của mình | |
| REQ-13 | Chi tiết | Manager hoặc người được giao | 200 phiếu + thiết bị + người nhận + event theo thời gian | |
| REQ-13 | Đoán ID | Phiếu người khác / id lạ / id không phải UUID | 404, không lộ gì | `not_found` |
| REQ-07, REQ-08 | Giao phiếu | Manager, thiết bị rảnh, technician, hạn tương lai | 201, `assigned`, `revision` 1, mã `P###` kế tiếp, đúng 1 event (`from` null, actor manager) | |
| REQ-68 | Giao sai | Người nhận không phải technician / thiết bị không có hoặc `active=false` / hạn đã qua hoặc sai định dạng | 422, không ghi gì | `invalid_input` |
| REQ-05 | Danh sách kỹ thuật viên | Manager / technician | `{id, name, email}` của technician / 403 | `forbidden` |
| REQ-07 | Ghi chú | Giao phiếu có `note` / không có | Chi tiết trả đúng `note` / `''` | |
| REQ-81 | Thiết bị có phiếu mở | Hai lệnh tuần tự hoặc đồng thời | Đúng 1 phiếu; lệnh kia 409 | `asset_has_open_inspection` |
| REQ-68 | ID, hạn sai định dạng | `assetId`/`assignedTo` không phải UUID; `dueAt` không có múi giờ | 422, không ghi gì | `invalid_input` |
| REQ-05 | Sai vai trò và sai body | Technician `POST` body hỏng | 403 | `forbidden` |
| REQ-81 | Giao lại sau duyệt | Thiết bị có phiếu đã `approved` (TB-005) | 201 | |
| REQ-45 | Body giả | `status`, `createdBy`, `revision`, `role` trong body | Bị bỏ qua | |
| REQ-36 | Migration 002 | `UPDATE`/`DELETE` event; `revision` 0; `brightness` 256 | DB từ chối | |

</frozen-after-approval>

## Code Map

- `server/src/app.ts` -- gắn router mới dưới `/api`, cạnh `authRouter`.
- `server/src/routes/auth.ts` -- mẫu: zod `safeParse`, `AppError(422, "invalid_input", ...)`, truy vấn thẳng bằng `pool`.
- `server/src/middleware/auth.ts` -- `requireAuth` chỉ gán `req.userId`; chưa có vai trò.
- `server/src/middleware/errors.ts` -- `AppError`; khai báo mở rộng `Request`.
- `server/src/db/migrate.ts` -- tự chạy mọi `.sql` theo tên; không cần sửa.
- `server/migrations/001_init.sql` -- `assets.code` UNIQUE phân biệt hoa thường; `location` NOT NULL; `inspections.status/revision/due_at`.
- `server/seed/seed.ts` -- 10 thiết bị, P001–P006 trên TB-001..006 (TB-005 đã `approved`, TB-007..010 rảnh).
- `server/tests/auth.test.ts` -- khẳng định số dòng 3/10/6/13, nên mỗi file test phải reset DB.

## Tasks & Acceptance

**Execution:**
- [x] `server/tests/db.ts` -- `resetDb()`: từ chối nếu không phải vitest hoặc `SELECT current_database()` không kết thúc bằng `_test` (so URL chưa đủ: `localhost` và `127.0.0.1` cùng một DB), rồi mới `DROP SCHEMA public CASCADE`, tạo lại, `migrate()`, `seed()`; `server/package.json` thêm `--no-file-parallelism`; `auth.test.ts` dùng `resetDb()`.
- [x] `server/tests/assets.test.ts`, `inspections.test.ts`, `migration002.test.ts` -- mỗi dòng ma trận có test; chạy `npm test`, ghi lại kết quả đỏ vào Implementation Notes.
- [x] `server/migrations/002_constraints.sql` -- cột `inspections.note text NOT NULL DEFAULT ''`; unique index `assets_code_lower_key` trên `lower(code)`; unique index `inspections_one_open_per_asset` trên `asset_id WHERE status <> 'approved'`; CHECK `revision >= 1`, `brightness` 0–255; trigger chặn UPDATE/DELETE `inspection_events`.
- [x] `server/src/middleware/auth.ts` -- `requireUser`: đọc vai trò từ DB (`id::text = $1`), không thấy thì 401.
- [x] `server/src/db/pool.ts` -- `pool.on("error")` ghi log `message`; test: phát `pool.emit("error")` không ném lỗi.
- [x] `server/src/routes/assets.ts`, `inspections.ts`, `technicians.ts`, `app.ts` -- 6 route.
- [x] `docs/decisions/0007-*.md` -- ADR mới theo mẫu: `inspections.note` (chốt phần ghi chú lúc giao của OQ-4; ghi chú nộp còn mở), route `GET /api/technicians`, vị trí tùy chọn. Không sửa 0006.
- [x] `docs/handoff.md` -- cập nhật trạng thái cuối task.

**Acceptance Criteria:**
- REQ-07: WHEN `npm run migrate` chạy trên DB đã seed theo 001, the system shall áp dụng 002 không lỗi.
- INV-1: WHEN `npm run build` và `npm test` chạy, the system shall thoát mã 0.

## Implementation Notes

- Đỏ trước khi viết route (`npm test`): 28 fail / 10 pass (assets 13/13, inspections 12/12, migration002 3/3 fail; `auth.test.ts` xanh).
- Sau khi viết: 38/38 xanh, `npm run build` exit 0, `npm run migrate` áp dụng `002`, lần hai "Không có migration mới".
- Router mới gắn trước `express.json`; POST đọc body (`jsonBody`) sau khi kiểm 401/403, để body hỏng không trả 422 trước.
- `requireUser`/`requireManager` là handler đơn, dùng sau `requireAuth` (truyền mảng làm Express mất suy kiểu).
- Thêm `middleware/body.ts` (kiểm body dùng chung); chuỗi có ký tự NUL trả 422 thay vì 500.

## Plan Change Log

- 23/12, sau review (người dùng duyệt): `Inspection` (danh sách và chi tiết) thêm `submittedAt`, `approvedAt` (thời điểm event mới nhất, chưa có thì `null`) vì `TicketList.tsx` cần khi nối web; `dueAt` từ 9999-12-31 trở đi trả 422 thay vì 500; thêm test REQ-46 (ghi event lỗi thì không còn phiếu).

## Review Triage Log

Lượt 1 (quick, 23/12): high 0, medium 3, low 3, false 0, maybe-false 0.

| Finding | Verdict | Route | Bằng chứng / xử lý |
|---|---|---|---|
| `dueAt` offset quá ±15:59 gây 500 | medium | patch | Trái REQ-68; đổi sang UTC trước khi bind, có test |
| `:id` chứa NUL gây 500 | medium | patch | Trái dòng REQ-13 "Đoán ID"; trả 404, có test |
| URL mã hóa phần trăm hỏng gây 500 | medium | patch | `URIError` của router rơi vào nhánh 500; trả 404, có test |
| `TRUNCATE` vẫn xóa được event | low | reject | Không code nào TRUNCATE; vai trò sở hữu DB cũng gỡ được trigger; sửa phải thêm migration |
| `AGENTS.md` mô tả `server/` đã cũ | low | defer | File ngữ cảnh agent, ghi vào `deferred-work.md` |
| Body `[]`/thiếu cho thông báo trống | low | patch | Thay bằng `body`, có test |

## Design Notes

- Giữ truy vấn trong `routes/` như `auth.ts`; chưa tách `services/` (ADR 0006 mục 2 cho đổi), tách khi làm 4 action.
- `:id` là UUID, phản hồi kèm `code` (`P001`).
- Mã phiếu: cùng một `client` trong transaction, chạy `pg_advisory_xact_lock(1500)` (1400 đã dùng cho migrate) thành câu riêng, rồi mới `max(substring(code from 2)::int) + 1`; gộp một câu có thể đọc snapshot cũ. Không dùng sequence vì seed chèn mã tường minh.
- REQ-81 và REQ-02 dựa vào unique index nên đúng cả khi đồng thời. Đổi `23505` theo `err.constraint`: `inspections_one_open_per_asset` → `asset_has_open_inspection`; `assets_code_key` hoặc `assets_code_lower_key` → `duplicate`; ràng buộc khác vẫn là 500.

## Verification

**Điều kiện:** `maint_app` sở hữu DB test (cần cho `DROP SCHEMA public`); thiếu quyền thì dừng và hỏi.

**Commands (trong `server/`):**
- `npm test` -- trước khi viết route: test mới fail (404/thiếu ràng buộc); sau đó: xanh hết.
- `npm run build` -- exit 0.
- `npm run migrate` -- lần một áp dụng 002, lần hai "Không có migration mới".
