---
title: 'MLB-15 lượt 3: LIMIT danh sách, sửa thiết bị, tài liệu API và cài DB'
type: feature
ticket: ''
created: '2026-12-25'
status: built
baseline_revision: 'b1a70a912f0a75952e034f781a0706ff18b3c831'
route: 'full'
route_source: 'auto'
risk: 'medium'
review: 'thorough'
review_source: 'pinned'
lenses_ran: ['blind-hunter', 'edge-case-hunter', 'verification-gap', 'intent-alignment']
review_loop_iteration: 0
context:
  - 'docs/decisions/0006-backend-express-postgres.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sub-issue B còn thiếu: danh sách không có trần số dòng, chưa sửa được thiết bị, chưa có tài liệu API và hướng dẫn cài database.

**Approach:** Thêm `LIMIT 500` cho ba route danh sách, thêm `PATCH /api/assets/:id`, viết `docs/api.md` và mục cài database trong `README.md`. Xong khi test mới pass và người khác làm theo README cùng `docs/api.md` là gọi được API.

## Boundaries & Constraints

**Always:**
- Quyền kiểm ở server, trước khi đọc body. Danh sách vẫn lọc theo quyền người gọi, và lọc trước khi cắt.
- `PATCH` chỉ đổi `name`, `location`; không đổi `code`, `active`.
- Tài liệu chỉ ghi điều code đang làm; không ghi mật khẩu, token hay secret thật.

**Never:** phân trang, lọc phía server, migration, thư viện mới, `web/`, sửa `GET /api/me`, `AGENTS.md`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 | Sửa thiết bị | Manager, `{name?, location?}`, ít nhất một trường | 200 `{id, code, name, location, active}`; trường không gửi giữ nguyên; chuỗi được trim; `location` được phép `""` | — |
| REQ-06 | Gửi kèm `code`, `active` | Cùng với `name` | Chỉ `name` đổi | — |
| REQ-06 | Body sai | `{}`, chỉ `code`, `name` rỗng, `null`, quá 200 ký tự, có NUL | Không đổi | 422 `invalid_input` |
| REQ-05 | Không phải manager | Technician, kể cả JSON hỏng | Không đổi | 403 `forbidden` |
| REQ-44 | Không token | — | Không đổi | 401 |
| REQ-06 | Id không có | UUID lạ, `TB-001`, `%00` | — | 404 `not_found` |
| R05 | Trần danh sách | Hơn 500 dòng hợp lệ | `GET /api/assets`, `/inspections`, `/technicians` trả đúng 500 dòng đầu theo thứ tự | — |
| R05 | Thứ tự phiếu | Có phiếu `approved` và chưa duyệt, có hai phiếu cùng `due_at` | Phiếu chưa duyệt trước, `approved` sau; trong mỗi nhóm xếp `due_at`, rồi `id` | — |
| R05 | Trần giữ phiếu chưa duyệt | 500 phiếu `approved` hạn sớm và một phiếu chưa duyệt hạn muộn | Phiếu chưa duyệt vẫn nằm trong 500 dòng | — |
| REQ-13, 72 | Trần và quyền | Technician có phiếu xếp sau 500 phiếu của người khác | Vẫn thấy phiếu và thiết bị của mình | — |

</frozen-after-approval>

## Code Map

- `server/src/routes/assets.ts` -- thứ tự guard của `POST` và `columns` là mẫu cho `PATCH` (schema thì viết riêng, xem Design Notes); `GET` sắp `code`.
- `server/src/routes/inspections.ts` -- `GET /inspections` sắp `due_at, code`.
- `server/src/routes/technicians.ts` -- sắp `email`.
- `server/src/middleware/` -- `requireManager`, `jsonBody`, `parseBody`, `text`, `AppError`; dùng lại.
- `server/tests/assets.test.ts`, `db.ts`, `inspection.ts` -- mẫu test và helper.
- `server/.env.example`, `src/config.ts`, `src/db/migrate.ts`, `seed/seed.ts`, `package.json`, `src/index.ts` (nghe `127.0.0.1:3000`) -- nguồn cho README.
- `README.md` -- đang có lệnh web/backend, chưa nói gì về database.

## Tasks & Acceptance

**Execution:**
- [x] `server/tests/assets.test.ts`, `server/tests/lists.test.ts` -- test theo ma trận, thấy fail trước khi sửa route. `lists.test.ts` tự `resetDb()`, chèn hàng loạt bằng `generate_series` (phiếu `approved` hoặc mỗi phiếu mở một thiết bị), mã/email chọn để biết chắc 500 dòng đầu; test cùng `due_at` đặt `id` ngược thứ tự `code`; phiếu của technician ở bài trần có `due_at` muộn hơn 500 phiếu người khác.
- [x] `server/src/routes/assets.ts` -- thêm `PATCH /assets/:id`; `LIMIT` cho `GET`.
- [x] `server/src/routes/inspections.ts`, `technicians.ts` -- `LIMIT`; phiếu sắp `(status = 'approved'), due_at, id`.
- [x] `docs/api.md` -- mọi route, gồm health, login, `/api/me`: header `Bearer`, hạn token, quyền, body (cả trường multipart và giới hạn ảnh), trả về, thân lỗi `{code,message,requestId}` và từng `code` mà server thật sự trả.
- [x] `docs/decisions/0010-tran-danh-sach.md` -- trần 500, thứ tự, danh sách bị cắt không báo, khi nào làm phân trang.
- [x] `README.md` -- thay khối "Cài backend" (liệt kê `npm install` từng gói) bằng `cd server` + `npm ci`; thêm cài database: PostgreSQL 15+; `CREATE ROLE maint_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE`, `\password maint_app`; `maintenance_lab` và `maintenance_lab_test` đều `OWNER maint_app`; chép `.env.example` (`JWT_SECRET` ≥16 ký tự, `SEED_PASSWORD`, mã hóa URL ký tự đặc biệt trong mật khẩu DB); chạy trong `server/`: `migrate`, `seed`, `dev`, `build`/`start`, `test`; email ba tài khoản seed và một lệnh gọi login.
- [x] `docs/handoff.md` -- cập nhật trạng thái.

**Acceptance Criteria:**
- R05: `docs/api.md` shall ghi trần 500 dòng, thứ tự từng danh sách, và việc nhận đủ 500 dòng có nghĩa là có thể đã bị cắt (số đếm chỉ là tối thiểu).
- REQ-25: `docs/api.md` shall ghi: tải ảnh có `requestId`, không có `expectedRevision`, làm tăng `revision`, gửi lại cùng file và trường; kết quả gửi lại là ảnh chụp cũ; `POST /assets`, `/inspections` không idempotent (gửi lại nhận 409); ghi chú nộp và lý do trả lại lấy từ event nào (ADR 0009); `PATCH` bỏ qua `code`, `active`.
- REQ-64: `docs/api.md` shall ghi quy tắc `expectedRevision`/`requestId`, cách gửi lại (giữ nguyên body) và quy tắc "ảnh tính được" của ADR 0009.
- WHEN người đọc chạy lần lượt các lệnh trong README trên máy có PostgreSQL trống, the commands shall tạo đủ DB để `npm test` và `npm run dev` chạy.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### Lượt 1 (thorough)

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| BH1 phiếu approved mới nhất bị cắt trước | low | reject | Intent chốt `due_at, id` trong nhóm; ADR 0010 ghi. |
| BH2 chưa nói rõ cắt thiết bị, kỹ thuật viên | low | reject | api.md nói chung cho ba danh sách. |
| BH3 chưa test thứ tự trong nhóm approved | low | reject | Cùng một ORDER BY, đã test ở nhóm chưa duyệt. |
| BH4 / EC1 / IA: câu trim quá rộng | low | patch | assetId, assignedTo, dueAt không trim. |
| BH5 / IA: quy tắc NUL sai với login | low | patch | Thu hẹp câu; lỗi code tách dòng dưới. |
| Login email có NUL trả 500 | medium | defer | loginBody không chặn NUL; có từ trước lượt này. |
| BH6 / EC2 / IA: trường lạ ở multipart | low | patch | multer `fields: 3`. |
| BH7 thiếu phạm vi requestId | low | patch | Khóa theo (user, action, requestId). |
| BH8 PATCH đổi hiển thị phiếu cũ | low | patch | select() join assets trực tiếp; ghi vào api.md. |
| BH9 / IA: thiếu phiên bản Node | low | patch | vitest đòi ^22.12 hoặc ^24. |
| BH10 AGENTS.md lạc hậu | low | defer | File chỉ dẫn agent. |
| EC3 thiếu %, ? trong mã hóa URL | low | patch | Thêm vào README. |
| EC4 UUID viết hoa trả 404 | low | reject | Quy ước `id::text` có sẵn ở mọi route. |
| IA `\password` dán cả khối | low | patch | Tách khối. |
| IA ví dụ curl không chạy ở PowerShell | low | patch | Một dòng curl.exe. |
| IA lý do trả lại chỉ hiện khi in_progress | low | patch | Ghi là quy tắc hiển thị. |
| IA PATCH body sai + id lạ trả 422; chưa test JSON hỏng của manager | low | reject | Ma trận không đòi; hành vi như các route khác. |
| IA README chưa chạy trên máy trống | medium | defer | Chưa kiểm được; chạy README trên PostgreSQL trống để chốt (unverified). |
| IA thay cả khối cài backend | false | — | Plan yêu cầu thay. |
| IA PRD sửa ngoài diff | false | — | Sửa OQ-4 từ lượt trước, người dùng không commit. |
| VG không thấy lỗ hổng | false | — | Không có finding. |

## Design Notes

- Trần là một hằng số dùng chung; không nhận tham số `limit` từ client.
- Schema riêng cho `PATCH`, không dùng `createBody.partial()`: `location` có `.default("")` nên sửa mỗi tên sẽ xóa mất vị trí. `{name: text(200).min(1).optional(), location: text(200).optional()}`, đòi ít nhất một trường.
- Chặn `id` có `\0` trước truy vấn (404), như `ownInspection`.
- `PATCH` một câu: `UPDATE assets SET name = coalesce($2, name), location = coalesce($3, location) WHERE id::text = $1 RETURNING …`.
- DB phải do `maint_app` sở hữu vì test chạy `DROP SCHEMA public`. Đặt mật khẩu bằng `\password` trong `psql`, không viết vào lệnh.

## Verification

**Commands** (trong `server/`):
- `npm test` -- expected: mọi test pass, gồm 101 test cũ.
- `npm run build` -- expected: exit 0.

**Manual checks:**
- Đối chiếu từng route trong `docs/api.md` với `server/src/routes/`.
- Lệnh SQL trong README không chạy được trong phiên này (không đụng server PostgreSQL); đọc soát.
