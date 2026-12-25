# 0006 — Backend dùng chung: Node/TypeScript + Express + PostgreSQL (`server/`)

- **Ngày:** 2026-12-20
- **Trạng thái:** đang áp dụng (chủ dự án duyệt ngày 2026-12-21)
- **Sửa ngày 2026-12-25:** cập nhật theo phần đã làm ở sub-issue A và B (PostgreSQL native, token, migration, seed, route mới, mục "Chưa chốt"). Chủ dự án yêu cầu sửa trực tiếp lần này.
- **Nguồn:** PDF "AI-Agent-Web-Delivery-Checklist" bài 11 và mẫu R03, R04, R05, R06; `docs/product-spec.md` (REQ-47, REQ-64, REQ-69, REQ-73, mục "Mã lỗi", OQ-2, OQ-3, OQ-4); mục "Chưa sửa, để tính khi triển khai" trong `docs/handoff.md`
- **Phạm vi:** thư mục `server/` mới: API, auth, PostgreSQL, upload ảnh và đường HTTPS nội bộ để app khác gọi. Không gồm việc nối web (W01–W07) vào API; việc đó làm riêng sau khi API chạy. Web, desktop và mobile sau này dùng chung một API này (CLAUDE.md: một phiếu, một API).
- **Thay thế:** không có. Bổ sung cho [0001](0001-hash-router.md)–[0005](0005-quay-lai-nguong-anh-toi-60.md), không đổi quyết định nào trong đó.

## Quyết định

### 1. Ngăn xếp và thư viện
`server/` là một package riêng: Node, TypeScript (`strict`), Express, `"type": "module"`.

| Nhóm | Gói | Dùng để |
|---|---|---|
| Runtime | `express`, `pg`, `zod`, `multer`, `argon2`, `jsonwebtoken`, `dotenv`, `sharp` (thêm theo [0008](0008-idempotency-va-luu-anh.md)) | HTTP, truy vấn PostgreSQL, kiểm dữ liệu vào, nhận file, băm mật khẩu, token, đọc `.env`, giải mã ảnh |
| Dev | `typescript`, `tsx`, `vitest`, `supertest`, `@types/node`, `@types/express`, `@types/pg`, `@types/multer`, `@types/jsonwebtoken` | build, chạy dev, test API |

- Việc chủ dự án duyệt ADR này **được tính là đồng ý** thêm đúng các gói trên (AGENTS.md cấm thêm thư viện khi chưa hỏi). Gói nào ngoài danh sách vẫn phải hỏi.
- ADR không ghi số phiên bản. `package-lock.json` của `server/` được commit và là nơi chốt phiên bản; `node_modules/` không commit.
- Script tối thiểu: `dev` (`tsx watch src/index.ts`), `build` (`tsc -p tsconfig.json`), `start` (`node dist/index.js`), `test` (`vitest run --no-file-parallelism`, vì các file test dùng chung một database), `migrate`, `seed`. `tsconfig`: target ES2022, module/moduleResolution `NodeNext`, `rootDir: src`, `outDir: dist`, `strict`.
- Lệnh cài chạy trong `server/`, không chạy ở gốc repo hay trong `web/`.

### 2. Cấu trúc `server/`
Mẫu R03 chỉ cố định `src/index.ts`; phần còn lại là đề xuất, đổi tên được khi làm story.

```
server/
  package.json  package-lock.json  tsconfig.json
  .env.example            # chỉ placeholder; .env thật không commit
  migrations/             # SQL theo thứ tự, chạy được lại
  seed/                   # dữ liệu mẫu; mật khẩu lấy từ env
  src/
    index.ts              # khởi động; có /api/health trước tiên
    routes/               # một file một nhóm: auth, assets, inspections, photos, technicians (health ở app.ts)
    services/             # transaction của lệnh ghi, lưu ảnh
    middleware/           # xác thực, vai trò, đọc body, requestId, xử lý lỗi
    db/                   # pool pg, truy vấn có tham số
  tests/                  # vitest + supertest
```
Thứ tự làm: `health` → kết nối DB và login → danh sách → một action có transaction → các endpoint còn lại. Server chỉ nghe `127.0.0.1:3000`.

### 3. PostgreSQL (mẫu R04)
- PostgreSQL 17 cài native trên máy (chốt 2026-12-21); không có `compose.yaml` hay Docker. Cách cài ở `README.md`.
- Tài khoản quản trị của PostgreSQL chỉ dùng để tạo role và database, không đưa vào `server/.env`. `maint_app` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE`) sở hữu `maintenance_lab` và `maintenance_lab_test`, là tài khoản API dùng. Đặt mật khẩu qua `\password`, không ghi vào file migration.
- `server/.env` chứa `DATABASE_URL`, `DATABASE_URL_TEST`, cấu hình JWT, `SEED_PASSWORD`, `UPLOAD_DIR`; không commit, tài liệu chỉ có placeholder. Không in env vào log.
- Schema đổi bằng file mới trong `migrations/`, chạy bằng `npm run migrate` (script tự viết bằng `pg`, ghi file đã áp dụng vào bảng `schema_migrations`). Test chỉ được xóa và tạo lại database `_test`.

### 4. Schema tối thiểu (bảng và trường theo PDF)
`users`, `assets`, `inspections`, `photos`, `inspection_events`, `action_receipts`.

- `users`: `id` UUID, `email` duy nhất, `display_name`, `password_hash`, `role`.
- `assets`: `id`, `code` duy nhất, `name`, `location`, `active`, `created_at`. QR chỉ chứa mã thiết bị (REQ-03).
- `inspections`: `id`, `code` duy nhất, `asset_id`, `assigned_to`, `created_by`, `status` (`assigned`, `in_progress`, `submitted`, `approved`), `due_at` (UTC), `revision`, `created_at`, `note` (ghi chú lúc giao, [0007](0007-ghi-chu-giao-phieu-va-route-ky-thuat-vien.md)). Mỗi thiết bị tối đa một phiếu chưa `approved`.
- `photos`: `id`, `inspection_id`, `storage_key`, MIME, kích thước ảnh, `brightness` (nullable), `analysis_version`, `created_by`, `created_at`. `brightness` do mobile đo, server lưu và không tính lại.
- `inspection_events`: `id`, `inspection_id`, `actor_id`, trạng thái từ/đến, `reason`, `request_id`, thời điểm. Chỉ thêm, không sửa, không xóa.
- `action_receipts`: khóa người dùng/hành động/idempotency, hash payload, revision đích, trạng thái và kết quả. Chi tiết xem mục "Chưa chốt".
- Seed: 1 quản lý, 2 kỹ thuật viên, 10 thiết bị, 6 phiếu. Mật khẩu seed lấy từ env cục bộ, băm bằng Argon2, không commit. `due_at` của phiếu seed tính tương đối theo lúc chạy seed.

### 5. Xác thực (mẫu R03)
- `POST /api/auth/login` trả access token sống 8 giờ (`JWT_EXPIRES_IN`), không có refresh token; `GET /api/me` xác nhận người dùng. Hết hạn thì đăng nhập lại (REQ-47; MVP không cần refresh token).
- Middleware dùng `jwt.verify` (không dùng `decode` thay verify) với `algorithms` là danh sách cho phép, kèm `issuer`, `audience` và kiểm hạn. Các tùy chọn này có trong `jsonwebtoken` (đã đối chiếu tài liệu); khi không đặt `algorithms` thư viện tự suy theo loại khóa, nên ADR yêu cầu đặt tường minh.
- Thuật toán: HS256 với `JWT_SECRET` trong env. Đây là suy ra từ mẫu R04 (chỉ có `JWT_SECRET`), PDF không nêu tên thuật toán.
- ID người dùng lấy từ token đã verify; vai trò hiện hành lấy từ DB; không tin `role` hay ID trong body do client gửi.

### 6. API và mã lỗi (mẫu R05)

| Route | Quy tắc |
|---|---|
| `POST /api/auth/login`, `GET /api/me` | băm mật khẩu bằng Argon2, token ngắn hạn |
| `GET/POST /api/assets`, `PATCH /api/assets/:id` | tạo/sửa thiết bị: quản lý |
| `GET/POST /api/inspections` | quản lý tạo và giao; danh sách luôn lọc theo quyền người gọi |
| `GET /api/technicians` | quản lý; danh sách kỹ thuật viên để giao phiếu ([0007](0007-ghi-chu-giao-phieu-va-route-ky-thuat-vien.md)) |
| `GET /api/inspections/:id` | chi tiết và lịch sử; phiếu của người khác trả 404 |
| `POST /api/inspections/:id/{start\|submit\|approve\|reject}` | kiểm vai trò, trạng thái, `expectedRevision` trong transaction |
| `POST /api/inspections/:id/photos` | xem mục 8 |
| `GET /api/photos/:id/content` | trả ảnh sau khi xác thực và kiểm quyền |
| `GET /api/health` | chỉ trạng thái tối thiểu, không lộ URL DB, token hay cấu hình |

Mã HTTP theo spec (mục "Mã lỗi"): 401 chưa đăng nhập hoặc hết phiên, 403 sai vai trò, 404 phiếu/ảnh không thuộc quyền (không lộ là có tồn tại), 409 sai trạng thái nguồn hoặc revision lệch, 413 ảnh quá 5 MiB, 422 dữ liệu sai. Thân lỗi JSON: `code`, `message`, `requestId`; không trả stack trace.
Ba danh sách trả tối đa 500 dòng ([0010](0010-tran-danh-sach.md)). Hợp đồng đầy đủ ở `docs/api.md`.
Danh sách route và schema là ví dụ chốt trước khi code; nếu đổi thì cập nhật cả app dùng nó và test.

### 7. Lệnh ghi và truy vấn
- Mỗi lệnh ghi chạy trong một transaction: kiểm người gọi, trạng thái và `revision`, cập nhật `revision`, ghi event, rồi commit. Cách kiểm revision là `UPDATE ... WHERE revision = expectedRevision` hoặc khóa dòng. Revision lệch thì trả 409 và không ghi gì dở dang.
- Mọi SQL dùng tham số (`$1`, `$2`, ...). Không ghép điều kiện bằng input của người dùng.
- Truy vấn theo thời gian (ví dụ phiếu quá hạn) nhận "bây giờ" từ một đồng hồ chốt trước, và có giới hạn số dòng. Quản lý và kỹ thuật viên dùng truy vấn riêng với quyền rõ ràng.

### 8. Upload ảnh
- Thứ tự: xác thực → kiểm quyền với phiếu → mới nhận file. Kiểm quyền phải chạy trước multer.
- `multer` với `memoryStorage` và `limits.fileSize` 5 MiB; `LIMIT_FILE_SIZE` (`MulterError`) được đổi thành 413 (đã đối chiếu tài liệu multer).
- Chỉ nhận JPEG và PNG, kiểm bằng magic bytes và MIME, không tin đuôi file; ảnh sai trả 422.
- Server tự sinh `storage_key`, không dùng đường dẫn do client gửi. File nằm ngoài web root; `GET /api/photos/:id/content` đòi xác thực và quyền, không phát thư mục upload công khai.
- Tải ảnh lên chỉ khi phiếu `in_progress` (REQ-69).

### 9. HTTPS nội bộ cho app khác (mẫu R06)
- Phương án lab: `tailscale serve 3000` (chạy foreground) trên máy lab được cấp quyền; API vẫn nghe `127.0.0.1:3000`. Không bật Funnel, không mở DB ra ngoài, không đổi chính sách chung của tailnet.
- Kiểm `/api/health` từ Android qua 4G bằng URL HTTPS mà CLI in ra. Phiếu và ảnh vẫn đòi token. HTTPS chỉ bảo vệ đường truyền; quyền vẫn do service kiểm.
- Cần máy lab, tài khoản Tailscale và điện thoại thật. Thiếu một trong ba thì ghi "bị chặn", không dùng kết quả chạy local hay mock thay cho kết quả live.

## Lý do
- Bài 11 yêu cầu một backend dùng chung cho web, desktop và Android; Express, `pg` và SQL thuần phù hợp quy mô MVP (một tổ chức, 10 thiết bị, 6 phiếu) và là bộ mẫu PDF đã dựng sẵn.
- Role `maint_app` tối thiểu, SQL có tham số, `jwt.verify` có `algorithms` tường minh, kiểm quyền trước khi nhận file: các điều này chặn các lỗi quyền và upload mà checklist yêu cầu có test từ chối.
- Quyền ở server: hệ thống phải từ chối kỹ thuật viên xem phiếu của người khác kể cả khi đoán đúng ID; ẩn nút chỉ là phụ (CLAUDE.md).

## Hệ quả
- Repo có thêm `server/`; AGENTS.md ghi cấu trúc và lệnh kiểm của nó.
- Hợp đồng lỗi: 413 và 422 chưa có trong `ApiErrorKind` của mock. CLAUDE.md cấm đổi các kind hiện có; cách ánh xạ (OQ-3) chưa chốt ở đây và quyết khi nối web.
- Test phải thật: dùng hai kỹ thuật viên khác nhau, quản lý và người chưa đăng nhập; thử ID phiếu của người khác, body sai, file sai và gửi lặp. Chỉ báo "test pass" khi đã chạy test thật.
- Database thật nên seed 10 thiết bị trong khi mock hiện có 6 (OQ-2); `dueAt` seed còn lệch với PDF, chốt khi viết seed.
- `.gitignore` cần chắc chắn chứa `server/.env`, `.env`, `server/node_modules/` và thư mục lưu ảnh.

## Đã chốt sau ADR này
- Hạn token: 8 giờ, không refresh token, không đăng xuất hay thu hồi phía server (2026-12-21).
- Phân trang: chưa làm, trần 500 dòng ([0010](0010-tran-danh-sach.md)).
- Idempotency; ảnh làm tăng `revision`, không sinh event: [0008](0008-idempotency-va-luu-anh.md).
- Giới hạn 20 ảnh mỗi lượt nộp: [0009](0009-ghi-chu-nop-va-gioi-han-anh.md).
- `brightness` ngoài 0–255 bị từ chối (422, và ràng buộc trong `002_constraints.sql`).
- OQ-4: [0007](0007-ghi-chu-giao-phieu-va-route-ky-thuat-vien.md) (ghi chú lúc giao), [0009](0009-ghi-chu-nop-va-gioi-han-anh.md) (ghi chú lúc nộp).

## Chưa chốt (để quyết khi làm story, không phải do ADR này mặc định)
- Dọn ảnh mồ côi giữa DB và kho ảnh; seed P004 chưa có ảnh.
- OQ-3 (ánh xạ lỗi sang `ApiErrorKind`).
- Đăng nhập lại bằng tài khoản khác khi đang giữ ảnh chưa gửi (mobile).
- Chưa đối chiếu tài liệu hiện hành cho `argon2`, `pg`, `zod`, `express` và `vitest`; phần ADR này về các gói đó chỉ nêu vai trò, không nêu cách gọi API cụ thể.

## Khi nào đổi
- Khi đổi cơ sở dữ liệu, framework hoặc cách phát hành server (bài F: lên Internet thật, domain, Nginx/TLS).
- Khi story đầu tiên cho thấy cấu trúc `server/` ở mục 2 không hợp.
- Khi chốt các mục "Chưa chốt": ghi vào ADR mới (ví dụ 0007), không sửa lịch sử ở đây.
Khi đổi: thêm ADR mới, ghi `Thay thế 0006` và đổi trạng thái file này thành "đã thay thế".

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu quyết định bị bỏ thì đổi trạng thái, không xóa lịch sử.
