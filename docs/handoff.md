# Handoff — Backend dùng chung và web (bài 11), làm nốt sub-issue B (MLB-15)

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Trạng thái
- Branch `feature/mlb-13-backend-dung-chung-va-web-nghiep` (issue chính MLB-13). Sub-issue làm thẳng trên nhánh này, commit ghi mã sub-issue. Phần đọc/tạo của MLB-15 đã commit (`19d5bfe`), chưa push.
- Sub-issue A đã merge (PR #20). Sub-issue B (MLB-15): đọc, tạo (ADR 0007), **lượt 1: start, ảnh (ADR 0008)** đã commit, chưa push; **lượt 2: submit, approve, reject (ADR 0009)** đã commit (`b1a70a9`), chưa push; **lượt 3: trần 500 dòng (ADR 0010), `PATCH /api/assets/:id`, `docs/api.md`, README cài DB** đã commit, chưa push. Việc của sub-issue B đã đủ.
- Có: `GET/POST /api/assets`, `PATCH /api/assets/:id`, `GET /api/technicians`, `GET/POST /api/inspections`, `GET /api/inspections/:id` (kèm `events`, `photos`), `POST /api/inspections/:id/{start,submit,approve,reject}`, `POST /api/inspections/:id/photos`, `GET /api/photos/:id/content`. `web/` vẫn dùng mock.
- Kiểm lượt 3 (25/12): `npm test` 110/110, `npm run build` exit 0. Các bước cài và lệnh SQL trong README mới đọc soát, chưa chạy trên máy trống; `PATCH` mới chạy qua test.
- Kiểm lượt 2 (24/12): `npm test` 101/101, `npm run build` exit 0. Submit/approve/reject mới chạy qua test, chưa gọi trên server build hay DB thật; ảnh chụp từ điện thoại chưa thử.

## Phạm vi sub-issue (chốt 23/12, theo bài 11)
- **B (MLB-15) — API nghiệp vụ và ảnh, bước 5, 6, 8.** Lệnh start/submit/approve/reject; upload và đọc ảnh; `LIMIT` cho danh sách; test quyền; `docs/api.md` hoặc HTTP collection; README cài DB.
- **C (MLB-16, cần xác nhận mã) — web thật và HTTPS, bước 7, 9, 10.** Phụ thuộc A, B. W01–W07 gọi API, QR chỉ chứa mã, giữ `ApiErrorKind` cũ, trạng thái theo `docs/screens.md`, nút Thử lại; chốt OQ-3 bằng ADR trước khi nối (đề xuất: giữ 5 loại cũ, thêm loại cho 404/409/422); dữ liệu và ảnh còn sau restart; giới hạn số lần đăng nhập rồi `tailscale serve 3000` (không Funnel), thử `/api/health` từ Android qua 4G; log test, video, Excel.

## Làm tiếp
- Chạy thử README trên PostgreSQL trống. Sau đó sang sub-issue C (MLB-16).

Cách làm: mỗi dòng ma trận I/O có test viết và thấy fail trước khi viết route. Test ghi DB dùng `resetDb()` (`server/tests/db.ts`). Route POST mới tự gắn `jsonBody` sau kiểm quyền (xem `app.ts`).

Đã chốt: upload tăng `revision`, không sinh event (ADR 0008); ghi chú nộp là `reason` của event `submitted`, tối đa 20 ảnh mỗi lượt tính từ lần trả lại gần nhất (ADR 0009, chốt OQ-4).

Sửa kèm khi đụng tới (từ review): `GET /api/me` với `sub` không phải UUID trả 500.

## Tồn đọng
- `JWT_EXPIRES_IN` chưa kiểm định dạng (`3600` cho token sống 3 giây); `JWT_SECRET` mới đòi 16 ký tự, chưa từ chối chuỗi mẫu `<...>`.
- Login: `trim()` email, giới hạn độ dài mật khẩu và số lần thử (bắt buộc trước khi mở HTTPS), `bearer` chữ thường; lỗi 4xx lạ của body-parser cũng trả 500; email chứa NUL trả 500 (`loginBody` không chặn).
- Danh sách: trần 500 dòng, cắt không báo (ADR 0010); chưa có phân trang, lọc phía server. Tạo phiếu không idempotent: mất phản hồi rồi Thử lại nhận 409 (xử lý ở W05).
- Charset/`Content-Encoding` lạ có thể trả 500.
- Ảnh (ADR 0008): chưa dọn file mồ côi; `COMMIT` không rõ kết quả (mất kết nối) thì giữ file (có thể thành mồ côi); chưa giới hạn số upload giải mã đồng thời (ảnh 64 triệu điểm ảnh tốn nhiều RAM); `sharp` giữ `failOn` mặc định `warning` (chốt 24/12), có thể từ chối vài JPEG từ máy ảnh.
- Khác: lỗi `listen` và tắt êm, `res.headersSent`, seed chặn production; `seed/`, `tests/` chưa được `build` kiểm kiểu (thiếu `@types/supertest`); thiếu test `/api/health`, 404 route lạ, nhánh 500.
- ADR 0006 còn nói `compose.yaml`/Docker, thực tế dùng native.
- OQ-1, OQ-2 (chưa đối chiếu seed với PDF), OQ-3 (mã lỗi → `ApiErrorKind`). Giả định chưa xác nhận: REQ-06, REQ-55, bảng Seams. Các mục "Chưa chốt" của ADR 0006.
- Web: W02, W04, W07 còn `Placeholder`; `dueNote` so UTC với giờ địa phương; chưa chạy tay W06.
- Stash: `stash@{0}` chứa file chưa track của sub-issue A; `stash@{1}` là WIP W06 cũ trên `dev`.

- Trigger append-only không chặn `TRUNCATE inspection_events` (chấp nhận, không code nào dùng).

## Mở phiên sạch
Nạp `docs/handoff.md`, `docs/product-spec.md`, ADR 0006, 0007, 0008, 0009, 0010 và `docs/api.md`. Theo `docs/context-map.md`.
