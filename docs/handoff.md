# Handoff — Backend khung server (MLB-14 sub-issue A, bước 1-4)

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Mục tiêu
Dựng khung `server/` theo ADR 0006: PostgreSQL, migration, seed, `POST /api/auth/login`, `GET /api/me`. Plan: `_bmad-output/plan-mlb-14-backend-khung-server.md`.

## Branch
`feature/mlb-14-sub-issue-a-backend-khung-server`, baseline `0491a85`. Chưa commit.

## Đã làm
- `server/src/app.ts` (`createApp`), `config.ts` (Zod, thiếu env thì dừng, chỉ in tên biến), `db/pool.ts`, `db/migrate.ts` (`schema_migrations`, khóa tư vấn), `migrations/001_init.sql` (6 bảng), `seed/seed.ts` (3 tài khoản, 10 thiết bị, 6 phiếu + 13 event, Argon2, `due_at` tương đối lúc seed), middleware `requestId`/lỗi JSON/`requireAuth` (HS256, issuer, audience, hạn), `routes/auth.ts`.
- Token sống 8 giờ (`JWT_EXPIRES_IN`), không refresh. Vai trò `/api/me` đọc từ DB. Email lạ và sai mật khẩu cùng 401, có băm giả để cân thời gian.
- `server/.env.example` (placeholder). `AGENTS.md` đã thêm `server/` và lệnh kiểm.

## Kiểm tra
- `npm run build` sạch; `npm test` 10/10 xanh (cả khi shell đặt `NODE_ENV=development`: `config.ts` nhận diện vitest qua `VITEST` và từ chối nếu `DATABASE_URL_TEST` trùng `DATABASE_URL`) trên DB `maintenance_lab_test` (test từ chối chạy nếu thiếu `DATABASE_URL_TEST`); `npm run migrate` hai lần: lần hai "Không có migration mới"; `npm run seed` chạy trên DB thật, seed chạy lại không nhân đôi.
- Đã gọi HTTP thật qua cổng 3000 (server đang chạy sẵn trên máy): `/api/health` 200, login sai 401, login đúng rồi `/api/me` 200 đúng vai trò, `/api/me` không token 401. Chưa chạy build/lint của `web/` (không đụng).

- Review quick đã chạy (xem `Review Triage Log` trong plan): sửa 413 bị trả 500 và thêm 2 test (claim `role` giả trong token, body quá 1 MB). `npm run build` chỉ kiểm `src/`, không kiểm `seed/` và `tests/`.

## Quyết định / giả định
- Event `from_status`/`to_status`, event tạo phiếu có `from_status` NULL; `revision` seed = 1 (assigned) … 4 (approved), theo "tăng khi đổi trạng thái".
- Chưa làm (đúng Never): route assets/inspections/photos, 4 action, upload, HTTPS, ánh xạ `ApiErrorKind` (OQ-3), chỗ lưu ghi chú (OQ-4) — nên cột ghi chú chưa có trong `inspections`/seed (ghi chú mock chưa đưa vào).
- Chưa có thu hồi token khi đăng xuất, giới hạn thử mật khẩu.

## Tồn đọng cần xử lý (không thuộc sub-issue A)
- ADR 0006 còn nói `compose.yaml`/Docker, chủ dự án đã chốt PostgreSQL 17 native: cần ghi chú vào ADR hoặc ADR mới, kèm README cài DB. 
- OQ-1 (quá hạn có thành tiêu chí không), OQ-2 (seed đã chốt `due_at` tương đối, 10 thiết bị; chưa đối chiếu lại với PDF), OQ-3, OQ-4. Ba nhãn giả định của PRD: REQ-06, REQ-55, bảng Seams.
- "Chưa sửa, để tính khi triển khai" (ADR 0006 mục Chưa chốt): thu hồi token, phân trang, đổi hạn/gán lại/hủy phiếu, ảnh mồ côi, idempotency chi tiết, ảnh có làm tăng revision/sinh event không, giới hạn số ảnh, `brightness` ngoài 0–255.
- Tồn từ web: W07, W02, W04 còn `Placeholder`; `dueNote` so chuỗi UTC với giờ địa phương; chưa chạy tay các ca W06; `stash@{0}` là WIP W06 trên `dev` (`Closes #7`), chưa xem.

## Việc nên làm trước/trong sub-issue B (từ review đầy đủ 3 lens)
- Migration: unique partial index `inspections(asset_id) WHERE status <> 'approved'`, CHECK `revision >= 1`, `brightness` 0–255, chặn UPDATE/DELETE `inspection_events`.
- Login: `trim()` email, giới hạn độ dài `password`, giới hạn số lần thử (bắt buộc trước R06/HTTPS), `Authorization: bearer` chữ thường, `JWT_EXPIRES_IN` kiểm định dạng, `sub` không phải UUID thì 401 thay vì 500.
- `index.ts`: xử lý lỗi `listen` và tắt êm (`pool.end()`); `pool.on('error')`; `errorHandler` cần `res.headersSent`.
- Test còn thiếu: chuỗi event và gán người của 6 phiếu seed, `/api/health`, 404 route lạ, nhánh 500 không lộ lỗi DB. Seed cần chặn khi `NODE_ENV=production`.

## Bước tiếp
Sub-issue B (danh sách/chi tiết phiếu, thiết bị, 4 action idempotent), rồi C (ảnh). Sửa ghi chú vào `docs/context-map.md` cho `docs/product-spec.md` nếu chưa có.
