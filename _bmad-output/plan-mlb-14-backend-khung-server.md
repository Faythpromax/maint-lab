---
title: 'Backend khung server: PostgreSQL, migration, seed, login (sub-issue A, bước 1-4)'
type: feature
ticket: ''
created: '2026-12-21'
status: built
baseline_revision: '0491a85af14115b32882cd4801377d5acfa34857'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: ['docs/decisions/0006-backend-express-postgres.md', 'docs/product-spec.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-47, REQ-43, REQ-80, INV-1

**Problem:** `server/` mới có `/api/health`. Chưa có DB, migration, dữ liệu mẫu, đăng nhập và xác thực token, nên chưa có gì để các lệnh phiếu và ảnh (sub-issue B) bám vào.

**Approach:** Theo ADR 0006 mục 2-5: nối PostgreSQL bằng role `maint_app`, tạo schema bằng migration SQL, seed (1 quản lý, 2 kỹ thuật viên, 10 thiết bị, 6 phiếu), làm `POST /api/auth/login` và `GET /api/me` với Argon2 và JWT có verify đầy đủ. Mỗi bước kiểm thật bằng test.

## Boundaries & Constraints

**Always:** INV-1 (server quyết định quyền): ID người dùng lấy từ token đã verify, vai trò lấy từ DB, không tin body. Secret chỉ ở `.env` (không commit), tài liệu chỉ có placeholder. SQL luôn có tham số. Giờ lưu UTC. Chủ dự án đã chốt 2026-12-21: (a) PostgreSQL 17 cài native trên máy (đúng ADR/PDF; bản 19 đã gỡ), không tạo `compose.yaml`; (b) access token sống 8 giờ, không refresh token; (c) migration là script `npm run migrate` tự viết bằng `pg`, ghi bảng `schema_migrations`; (d) `due_at` của 6 phiếu tính tương đối theo lúc seed như mock; (e) test chạy trên database riêng `maintenance_lab_test` (chủ dự án đã tạo role `maint_app` và hai database bằng pgAdmin); (f) 4 thiết bị demo thêm do Claude đặt theo phong cách của 6 thiết bị mock: TB-007 Tháp giải nhiệt trung tâm (Khu A - Sân thượng kỹ thuật), TB-008 Máy biến áp phân phối 1600kVA (Khu C - Trạm biến áp ngoài trời), TB-009 Cầu trục 5 tấn xưởng 2 (Khu D - Xưởng sản xuất 2), TB-010 Bơm chữa cháy dự phòng (Khu E - Trạm bơm PCCC). Lỗi là JSON `code`, `message`, `requestId`, không stack trace.

**Never:** Web, upload ảnh, route assets/inspections và 4 action (sub-issue B và C). HTTPS/Tailscale (R06). Refresh token. Ánh xạ `ApiErrorKind` (OQ-3) và chỗ lưu ghi chú (OQ-4). Thêm gói ngoài danh sách ADR 0006. `docker compose down -v` hay xóa volume.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-47 | Đăng nhập đúng | email và mật khẩu của tài khoản seed | 200, trả access token ngắn hạn | Không có |
| REQ-47 | Sai mật khẩu hoặc email lạ | email/mật khẩu sai | 401, cùng một thông báo cho cả hai trường hợp | Không lộ email có tồn tại |
| REQ-47 | Thân request thiếu hoặc sai kiểu | thiếu `password` | 422 | Báo trường sai, không stack trace |
| REQ-47 | `/api/me` với token hợp lệ | `Authorization: Bearer` đúng | 200, id, tên, vai trò (vai trò đọc từ DB) | Không có |
| REQ-43 | Không có token, token sai chữ ký, sai issuer/audience, thuật toán lạ, hết hạn | các token hỏng | 401 | Không dùng `decode` thay verify |
| INV-1 | Body gửi kèm `role` hoặc `id` | body có `role: manager` | Bị bỏ qua; quyền theo DB | Không có |

</frozen-after-approval>

## Code Map

- `server/src/index.ts` -- chỉ có health và `listen`; tách `createApp()` sang `app.ts` để supertest nhập được
- `server/package.json`, `tsconfig.json` -- đã có sẵn gói theo ADR; thêm script `migrate`, `seed`; không thêm gói
- `docs/decisions/0006-backend-express-postgres.md` -- schema, route, quy tắc auth
- `web/src/mock/data.ts` -- nguồn tên và email tài khoản demo, 6 thiết bị, 6 phiếu để seed khớp
- `AGENTS.md` -- phải thêm `server/` và lệnh kiểm khi xong (ADR mục Hệ quả)

## Tasks & Acceptance

**Execution:**
- [x] `server/.env.example` -- placeholder: `DATABASE_URL`, `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, hạn token, `SEED_PASSWORD` -- không có secret thật
- [x] `server/src/config.ts` -- đọc và kiểm env bằng Zod, thiếu thì dừng rõ lý do
- [x] `server/src/app.ts`, `server/src/index.ts` -- `createApp()`; `index.ts` chỉ `listen` trên `127.0.0.1`
- [x] `server/src/db/pool.ts`, cách migration theo Open Question 4 -- kết nối bằng `maint_app`, chạy lại được
- [x] `server/migrations/001_init.sql` -- 6 bảng theo ADR mục 4 (`users`, `assets`, `inspections`, `photos`, `inspection_events`, `action_receipts`)
- [x] `server/seed/` -- 3 tài khoản, 10 thiết bị, 6 phiếu cùng event; Argon2, mật khẩu từ `SEED_PASSWORD`
- [x] `server/src/middleware/` -- `requestId`, xác thực token (`algorithms`, issuer, audience, hạn), xử lý lỗi JSON
- [x] `server/src/routes/auth.ts` -- login (Zod) và `/api/me`
- [x] `server/tests/` -- vitest và supertest cho từng dòng ma trận
- [x] `AGENTS.md`, `docs/handoff.md` -- cập nhật cấu trúc, lệnh, trạng thái

**Acceptance Criteria:**
- REQ-47: WHEN email và mật khẩu đúng, the server shall trả token hết hạn sau hạn đã chọn
- REQ-43: IF token thiếu, sai hoặc hết hạn, THEN the server shall trả 401 JSON có `requestId`
- INV-1: WHILE xử lý `/api/me`, the server shall lấy vai trò từ DB, không từ token hay body
- REQ-80: WHEN lưu mốc thời gian, the server shall lưu UTC
- the migration shall chạy lại lần hai mà không lỗi hay nhân đôi dữ liệu

## Implementation Notes

## Plan Change Log

## Review Triage Log

- Lens quick, 7 phát hiện.
- patch (đã sửa): lỗi body-parser 413 bị trả 500 (`errors.ts`, thêm test); test INV-1 chưa phủ token mang claim `role` (thêm test).
- defer: ADR 0006 còn nói `compose.yaml`/Docker trong khi chủ dự án chốt PostgreSQL 17 native, và chưa có README hướng dẫn cài; `CLAUDE.md` còn ghi "chưa có backend".
- low, không sửa: `npm run build` không kiểm kiểu `seed/` và `tests/` (`tsc --noEmit` riêng: seed sạch, test chỉ thiếu `@types/supertest`, ngoài danh sách ADR); `CREATE TABLE IF NOT EXISTS schema_migrations` ngoài khóa tư vấn (một máy dev).
- false: email seed không chữ thường. Cả 3 email seed đều là literal chữ thường nên login khớp.
- handoff mất tồn đọng cũ: đã khôi phục ở `docs/handoff.md`.

## Design Notes

Tách `createApp()` khỏi `listen`: supertest gọi app trực tiếp, không mở cổng.

## Verification

**Commands:**
- `cd server && npm run build` -- expected: tsc không lỗi
- `cd server && npm test` -- expected: mọi ca ở ma trận đều xanh, chạy thật
- `cd server && npm run migrate` chạy hai lần -- expected: lần hai không lỗi

**Manual checks (if no CLI):**
- Gọi `POST /api/auth/login` rồi `GET /api/me` bằng HTTP client với tài khoản seed: 200 đúng người; bỏ token: 401
