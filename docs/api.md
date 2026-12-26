# API MaintenanceLab

Server nghe `http://127.0.0.1:3000`. Cài đặt: xem `README.md`.

## Quy ước chung

- Body gửi lên là JSON (`Content-Type: application/json`, tối đa 1 MB), trừ tải ảnh (multipart).
- Trừ `GET /api/health` và `POST /api/auth/login`, mọi route cần header `Authorization: Bearer <accessToken>` (viết đúng `Bearer`).
- Token sống theo `JWT_EXPIRES_IN` (mặc định `8h`). Không có refresh token hay đăng xuất phía server; hết hạn thì đăng nhập lại.
- Vai trò: `manager`, `technician`, đọc từ database ở mỗi request.
- Thời gian trả về là ISO 8601 UTC. Các trường chữ tự do (`code`, `name`, `location`, `note`, `reason`, `requestId`, `analysisVersion`) được cắt khoảng trắng đầu cuối và không được chứa ký tự NUL. Trường lạ bị bỏ qua, trừ multipart khi tải ảnh (xem mục đó).
- Mọi response có header `X-Request-Id`.

### Lỗi

```json
{ "code": "invalid_input", "message": "Dữ liệu sai: name", "requestId": "..." }
```

`requestId` ở đây là mã của request HTTP, không phải `requestId` client gửi trong lệnh ghi.

| HTTP | `code` | Khi nào |
|---|---|---|
| 401 | `unauthorized` | Thiếu, sai hoặc hết hạn token; người dùng không còn |
| 401 | `invalid_credentials` | Đăng nhập sai email hoặc mật khẩu |
| 403 | `forbidden` | Sai vai trò |
| 404 | `not_found` | Không có route hoặc bản ghi; phiếu, ảnh của người khác cũng trả 404 |
| 409 | `duplicate` | Mã thiết bị đã tồn tại |
| 409 | `asset_has_open_inspection` | Thiết bị đang có phiếu chưa duyệt |
| 409 | `revision_mismatch` | `expectedRevision` đã cũ |
| 409 | `invalid_state` | Trạng thái phiếu không cho thao tác này |
| 409 | `request_id_reused` | `requestId` đã dùng với nội dung khác |
| 413 | `payload_too_large` | Ảnh quá 5 MiB hoặc JSON quá 1 MB |
| 429 | `too_many_attempts` | Đã sai 5 lần đăng nhập trong 15 phút cho email đó |
| 422 | `invalid_input` | Dữ liệu sai hoặc thiếu; file không phải JPEG/PNG đọc được |
| 422 | `invalid_body` | JSON hỏng |
| 422 | `photo_required` | Nộp khi chưa có ảnh tính được |
| 422 | `too_many_photos` | Đã đủ 20 ảnh tính được |
| 500 | `internal_error` | Lỗi máy chủ (gồm cả charset hoặc `Content-Encoding` lạ) |

Thứ tự kiểm: đăng nhập → vai trò → quyền với phiếu → body. Vì vậy người không có quyền nhận 401/403/404 dù body sai.

### Danh sách

Ba danh sách trả mảng JSON, tối đa **500 dòng**, lọc theo quyền trước khi cắt, không phân trang (ADR 0010). Tham số lọc duy nhất là `assetId` của `GET /api/inspections` (ADR 0013). Server không báo đã cắt: nhận đủ 500 dòng nghĩa là có thể còn nữa, nên số đếm chỉ là tối thiểu.

| Danh sách | Thứ tự |
|---|---|
| `GET /api/assets` | `code` |
| `GET /api/inspections` | Phiếu chưa duyệt trước, `approved` sau; trong mỗi nhóm theo `dueAt` rồi `id` |
| `GET /api/technicians` | `email` |

## Hệ thống và đăng nhập

### `GET /api/health`
Không cần token. `200 {"status":"ok"}`. Không kiểm database.

### `POST /api/auth/login`
Body `{email, password}`, đều bắt buộc. Email không phân biệt hoa thường, tối đa 254 ký tự. Trả `200 {accessToken}`. Lỗi: 401 `invalid_credentials`, 422, 429 `too_many_attempts`.

Mỗi email được sai 5 lần trong 15 phút (tính từ lần sai đầu); sau đó mọi lần thử, kể cả đúng mật khẩu, nhận 429 cho tới hết 15 phút. Đăng nhập đúng thì xóa số đếm. Số đếm nằm trong bộ nhớ, mất khi khởi động lại server.

### `GET /api/me`
Trả `200 {id, email, name, role}`.

## Thiết bị

Thiết bị: `{id, code, name, location, active}`.

### `GET /api/assets`
Quản lý thấy tất cả. Kỹ thuật viên chỉ thấy thiết bị có phiếu giao cho mình.

### `POST /api/assets` (quản lý)
Body `{code, name, location?}`: `code` 1–50 ký tự, `name` 1–200, `location` tối đa 200 (mặc định `""`). Trả `201` thiết bị. Mã trùng (không phân biệt hoa thường): 409 `duplicate`.

Không idempotent: gửi lại sau khi đã tạo nhận 409.

### `PATCH /api/assets/:id` (quản lý)
Body `{name?, location?}`, ít nhất một trường: `name` 1–200 ký tự, `location` tối đa 200 (được `""`), không nhận `null`. Trường không gửi giữ nguyên. `code`, `active` gửi kèm bị bỏ qua. Trả `200` thiết bị. Lỗi: 404, 422.

Phiếu (kể cả đã duyệt) hiện tên và vị trí hiện tại của thiết bị; lần sửa không được ghi vào lịch sử; lệnh ghi được gửi lại vẫn trả giá trị cũ.

## Kỹ thuật viên

### `GET /api/technicians` (quản lý)
Trả `[{id, name, email}]`.

## Phiếu

```
{ id, code, status, revision, dueAt, note, createdAt, submittedAt, approvedAt,
  asset: {id, code, name, location},
  assignee: {id, name, email} }
```

`status`: `assigned` → `in_progress` → `submitted` → `approved`; trả lại đưa `submitted` về `in_progress`. `note` là ghi chú của quản lý lúc giao. `submittedAt`, `approvedAt` là `null` nếu chưa có. `submittedAt` là lần nộp gần nhất, vẫn giữ sau khi phiếu bị trả lại; xét trạng thái bằng `status`.

**Chi tiết phiếu** thêm:

- `events: [{id, from, to, reason, actor: {id, name, email}, createdAt}]`, cũ trước.
- `photos: [{id, mimeType, size, brightness, analysisVersion, createdAt, uploader: {id, name, email}}]`, mới trước.

Ghi chú nộp là `reason` của event `to = "submitted"` mới nhất (`null` nếu để trống); sau khi bị trả lại, đó là ghi chú của lượt trước. Lý do trả lại là `reason` của event `from = "submitted", to = "in_progress"` mới nhất. API trả event này ở mọi trạng thái; client chỉ nên hiện lý do khi phiếu `in_progress` (ADR 0009).

### `GET /api/inspections`
Danh sách phiếu (không kèm `events`, `photos`). Kỹ thuật viên chỉ thấy phiếu của mình.

Query `assetId?` (UUID): chỉ lấy phiếu của thiết bị đó, lọc trước khi cắt 500 dòng (ADR 0013). Lọc quyền vẫn áp dụng: thiết bị không có, hoặc không có phiếu nào của người gọi, trả `[]`. Sai định dạng, rỗng hoặc lặp tham số: 422 `invalid_input`.

### `GET /api/inspections/:id`
Chi tiết phiếu. Kỹ thuật viên xem phiếu người khác nhận 404.

### `POST /api/inspections` (quản lý)
Body `{assetId, assignedTo, dueAt, note?}`: hai UUID; `dueAt` ISO 8601 có múi giờ, ở tương lai; `note` tối đa 2000 ký tự. Trả `201` chi tiết phiếu. Lỗi: 422 (người nhận không phải kỹ thuật viên, thiết bị không có hoặc đã ngưng), 409 `asset_has_open_inspection`.

Không idempotent: gửi lại sau khi đã tạo nhận 409.

## Lệnh ghi trên phiếu

### `expectedRevision` và `requestId`

- Bắt đầu, Nộp, Duyệt, Trả lại đều cần `expectedRevision` (số nguyên ≥ 1, lấy từ `revision` của phiếu) và `requestId` (chuỗi 1–100 ký tự do client sinh, mỗi thao tác một mã, ví dụ UUID).
- Mất phản hồi: **gửi lại nguyên body cũ** (cùng `requestId`, cùng `expectedRevision`). Lệnh đã thành công trả lại kết quả đã lưu, không tạo event thứ hai.
- Kết quả gửi lại là ảnh chụp tại lúc lệnh chạy lần đầu; sau khi thử lại nên tải lại phiếu.
- `requestId` được tính riêng theo người dùng và loại lệnh (bắt đầu, nộp, duyệt, trả lại, tải ảnh). Cùng người, cùng loại lệnh mà khác nội dung hoặc khác phiếu: 409 `request_id_reused`. Lệnh bị lỗi không được lưu.
- `revision` cũ: 409 `revision_mismatch`; tải lại phiếu rồi gửi lệnh mới với `requestId` mới.

Cả bốn lệnh trả `200` chi tiết phiếu.

| Route | Ai | Trạng thái đầu → cuối | Body thêm |
|---|---|---|---|
| `POST /api/inspections/:id/start` | kỹ thuật viên được giao | `assigned` → `in_progress` | — |
| `POST /api/inspections/:id/submit` | kỹ thuật viên được giao | `in_progress` → `submitted` | `note?` tối đa 2000 ký tự |
| `POST /api/inspections/:id/approve` | quản lý | `submitted` → `approved` | — |
| `POST /api/inspections/:id/reject` | quản lý | `submitted` → `in_progress` | `reason` 1–2000 ký tự, bắt buộc |

### Ảnh tính được (ADR 0009)

Ảnh tính được là ảnh tải sau lần trả lại gần nhất; chưa bị trả lại thì tính mọi ảnh. Nộp cần ít nhất một ảnh tính được (422 `photo_required`), mỗi lượt tối đa 20. Client có thể so `createdAt` của ảnh với event `submitted → in_progress` mới nhất để gợi ý nút Nộp; thời gian chỉ tới mili giây nên server mới là bên quyết định.

### `POST /api/inspections/:id/photos` (kỹ thuật viên được giao)

`multipart/form-data`, phiếu phải `in_progress`.

| Trường | Bắt buộc | Nội dung |
|---|---|---|
| `file` | có | Một file JPEG hoặc PNG, tối đa 5 MiB và 64 triệu điểm ảnh, MIME khớp nội dung |
| `requestId` | có | 1–100 ký tự |
| `brightness` | không | Số 0–255 |
| `analysisVersion` | không | Tối đa 50 ký tự |

Tối đa 3 trường chữ và 1 file: thêm trường chữ thứ tư, file thứ hai hoặc file ở tên khác `file` bị 422 `invalid_input`. Không có `expectedRevision`. Trả `201 {photo, revision}` (`photo` như trong chi tiết phiếu). Tải ảnh **làm tăng `revision`**: dùng `revision` mới cho lệnh Nộp.

Gửi lại: cùng `requestId`, cùng file, cùng MIME và các trường; trả kết quả cũ (`revision` trong đó có thể đã cũ), không tạo ảnh trùng.

Lỗi: 409 `invalid_state` hoặc `request_id_reused`, 413, 422 `invalid_input` hoặc `too_many_photos`.

```powershell
curl.exe -X POST http://127.0.0.1:3000/api/inspections/<id>/photos -H "Authorization: Bearer <accessToken>" -F "requestId=<uuid>" -F "file=@anh.jpg;type=image/jpeg"
```

### `GET /api/photos/:id/content`
Trả nội dung file ảnh (`Content-Type` của ảnh, `Cache-Control: private, no-store`). Quản lý xem mọi ảnh; kỹ thuật viên chỉ ảnh của phiếu mình, còn lại 404.
