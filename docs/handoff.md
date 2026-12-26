# Handoff — Backend dùng chung và web (bài 11), sub-issue C (#19): phần web đã nối API

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Trạng thái
- Branch hiện tại: `feature/web-sua-ton-dong` (từ `feature/web-giao-dien-theo-design`). Nhánh `feature/mlb-13-backend-dung-chung-va-web-nghiep` (issue chính MLB-13) đã merge vào `dev` (PR #22, `2c0beae`), gồm phần đọc/tạo của MLB-15 (`19d5bfe`).
- Sub-issue A đã merge (PR #20). Sub-issue B (MLB-15): đọc, tạo (ADR 0007), **lượt 1: start, ảnh (ADR 0008)** đã merge; **lượt 2: submit, approve, reject (ADR 0009)** (`b1a70a9`) đã merge; **lượt 3: trần 500 dòng (ADR 0010), `PATCH /api/assets/:id`, `docs/api.md`, README cài DB** đã merge. Việc của sub-issue B đã đủ.
- Có: `GET/POST /api/assets`, `PATCH /api/assets/:id`, `GET /api/technicians`, `GET/POST /api/inspections`, `GET /api/inspections/:id` (kèm `events`, `photos`), `POST /api/inspections/:id/{start,submit,approve,reject}`, `POST /api/inspections/:id/photos`, `GET /api/photos/:id/content`.
- Sub-issue C, phần web (25/12, `51c7746`, đã merge): W01–W07 gọi API thật theo ADR 0011, `web/src/mock/` đã xóa. `npm test` 30/30, `npm run build`, `npm run lint` pass. Đã chạy tay bằng trình duyệt tự động (Edge) trên DB test: đăng nhập, W01–W07, server tắt rồi mở lại, khởi động lại server và web; ảnh và nộp/trả lại tạo bằng gọi API (chưa có app mobile).
- Kiểm lượt 3 (25/12): `npm test` 110/110, `npm run build` exit 0. Các bước cài và lệnh SQL trong README mới đọc soát, chưa chạy trên máy trống; `PATCH` mới chạy qua test.
- Kiểm lượt 2 (24/12): `npm test` 101/101, `npm run build` exit 0. Submit/approve/reject mới chạy qua test, chưa gọi trên server build hay DB thật; ảnh chụp từ điện thoại chưa thử.

## Restyle web W01–W07 theo bản thiết kế (26/12)
- Branch `feature/web-giao-dien-theo-design` từ `origin/dev` (`2c0beae`), đã commit, nhánh riêng **chưa push**. Plan: `docs/superpowers/plans/2026-12-26-web-giao-dien-theo-design.md`.
- Xong phần trình bày cả 7 màn (CSS thuần, `components/Icons.tsx`, `components/StatusBadge.tsx`); không đổi `api.ts`, `useLoad.ts`, route, server, không thêm thư viện.
- Đã kiểm: `npm test` 35/35, `npm run build`, `npm run lint` pass. Chụp bằng Edge trên DB test, cả 7 màn ở 1440px và 1280px (W06, W07 cả hai vai trò) cạnh bản thiết kế, thêm một lượt chặn Google Fonts: không tràn ngang, không vỡ bố cục.
- Chỉ so bằng giả lập (`page.route`), chưa gặp thật: không khớp bộ lọc, chuỗi rất dài.
- Chưa so: banner "Đã giao phiếu…" ở W07 (thiết kế W07 không vẽ).
- Luồng W01–W07 sau restyle (26/12): 25/25 bước đạt, chạy bằng script Playwright trên Edge với DB test (không phải người bấm tay), không có pageerror; console chỉ có lỗi HTTP của các tình huống cố ý (401/404/409/502). Bắt đầu, tải ảnh (ảnh đơn sắc, độ sáng do script gửi), nộp, trả lại, duyệt làm bằng gọi API. "Server tắt" là tắt API :3100 sau proxy Vite (502); token hết hạn là token ký lại với `exp` quá khứ. QR tải về được so điểm ảnh với QR sinh từ mã thiết bị, chưa quét bằng điện thoại.
- Khác thiết kế có chủ ý:
  - Chung: chỉ hiện dữ liệu API (bỏ số demo, "C++ Native Core", "Phân quyền", mã lỗi demo); logo và nút chính theo bảng "Quyết định" của plan; hết phiên thì về W01 kèm banner, không vẽ tại chỗ; ô email không điền sẵn; kỹ thuật viên avatar một chữ ("A", thiết kế "TA").
  - Chung: câu mô tả ở W02, W03, W05, W06 bỏ chữ "định kỳ".
  - W01: giữ chữ nút "Đăng nhập" và câu lỗi hiện có.
  - W02: thêm thẻ "Quá hạn" (5 thẻ); menu không mờ khi đang tải.
  - W03: thêm nút "Sửa"; icon menu "Thiết bị" là bánh răng; lỗi trùng mã không nêu tên thiết bị đang dùng.
  - W04: nút "Tải QR"; không đè mã lên ảnh QR; không có "Tạo bởi".
  - W05: lưu xong chuyển sang W07 (không có thẻ tóm tắt như khung 5); `?device=` sai hoặc đã ngưng thì báo lỗi tại ô ngay khi tải; nhãn cạnh ô ghi "Không hợp lệ" khi ô đã có giá trị (vd. hạn đã qua).
  - W06: bỏ pill "đồng bộ thời gian thực" và nút "Đăng nhập lại"; dòng phụ mã phiếu là "Tạo: …"; giữ "Làm mới" khi không khớp bộ lọc; lỗi tải danh sách thì nút "Tạo & Giao phiếu" vẫn bấm được.
  - W07: không có mô tả phiếu; khung chưa có ảnh chỉ ghi "Chưa có ảnh"; nút "Thử lại" lỗi ảnh màu đỏ.

## Sửa tồn đọng web (27/12)
- Branch `feature/web-sua-ton-dong`, đã commit và push. Plan: `docs/superpowers/plans/2026-12-27-web-sua-ton-dong.md`.
- W03: modal thêm/sửa là `<dialog>` (đóng bằng Esc, giữ focus, không đóng khi đang lưu). W06: lỗi tải danh sách thì nút "Tạo & Giao phiếu" không còn bị mờ.
- `GET /api/inspections?assetId=` lọc trước khi cắt 500 dòng, W04 dùng tham số này (ADR 0013). **Server đang chạy ở `:3000` phải khởi động lại** mới lọc; trước đó W04 vẫn lọc ở client như cũ.
- Kiểm: web `npm test` 36/36, `build`, `lint` pass; server `npm test` 118/118, `build` pass.
- Kiểm thật trên DB test, không dùng `page.route` (Edge, Vite dev): đang tải và quá 15 giây (khóa bảng `users`), tắt/bật API rồi "Thử lại", token hết hạn, rỗng, sai mật khẩu, KTV mở phiếu người khác, mất file ảnh.
- `vite preview` (chạy trước khi sửa focus W03; sau đó chỉ chạy lại script modal) trên Edge, Firefox và WebKit (bản Playwright, **không phải Safari thật**): hai vai trò, W01–W07, nạp lại `/tickets/<id>`, không có lỗi console; QR tải từ W04 giải mã bằng `jsQR` đúng mã (TB-001, TB-007).
- Đã sửa (WebKit): đóng form "Sửa" ở W03 mở bằng chuột từng làm focus nhảy về "Thêm thiết bị" và trang cuộn lên đầu. Script modal W03 pass trên WebKit, Firefox (bản Playwright) và Edge.
- Chưa làm: **chưa quét QR bằng điện thoại** (mở W04, quét bằng camera, phải ra đúng mã thiết bị); chưa thử Safari thật, Chrome, cử chỉ back Android, IME thật, trình đọc màn hình; chưa chụp riêng khung đang tải ảnh ở W07.

## Phạm vi sub-issue (chốt 23/12, theo bài 11)
- **B (MLB-15) — API nghiệp vụ và ảnh, bước 5, 6, 8.** Lệnh start/submit/approve/reject; upload và đọc ảnh; `LIMIT` cho danh sách; test quyền; `docs/api.md` hoặc HTTP collection; README cài DB.
- **C (MLB-16, issue #19):** web và giới hạn đăng nhập sai đã làm; `tailscale serve 3000` thử được từ Android. Còn lại: log test, video, Excel.

## Làm tiếp
- Phần còn lại của sub-issue C: log test, video, Excel.
- Chạy thử README trên PostgreSQL trống.

Cách làm: mỗi dòng ma trận I/O có test viết và thấy fail trước khi viết route. Test ghi DB dùng `resetDb()` (`server/tests/db.ts`). Route POST mới tự gắn `jsonBody` sau kiểm quyền (xem `app.ts`).

Đã chốt: upload tăng `revision`, không sinh event (ADR 0008); ghi chú nộp là `reason` của event `submitted`, tối đa 20 ảnh mỗi lượt tính từ lần trả lại gần nhất (ADR 0009, chốt OQ-4).

Sửa kèm khi đụng tới (từ review): `GET /api/me` với `sub` không phải UUID trả 500.

## Tồn đọng
- `JWT_EXPIRES_IN` chưa kiểm định dạng (`3600` cho token sống 3 giây); `JWT_SECRET` mới đòi 16 ký tự, chưa từ chối chuỗi mẫu `<...>`.
- Login: chưa giới hạn độ dài mật khẩu, `bearer` chữ thường; lỗi 4xx lạ của body-parser cũng trả 500; email chứa NUL trả 500 (`loginBody` không chặn). Giới hạn đăng nhập sai đếm theo email trong bộ nhớ, nên người khác có thể khóa tạm một tài khoản.
- Danh sách: trần 500 dòng, cắt không báo (ADR 0010); chưa có phân trang; phía server mới lọc theo `assetId` (ADR 0013). Tạo phiếu không idempotent: mất phản hồi rồi Thử lại nhận 409 (xử lý ở W05).
- Charset/`Content-Encoding` lạ có thể trả 500.
- Ảnh (ADR 0008): chưa dọn file mồ côi; `COMMIT` không rõ kết quả (mất kết nối) thì giữ file (có thể thành mồ côi); chưa giới hạn số upload giải mã đồng thời (ảnh 64 triệu điểm ảnh tốn nhiều RAM); `sharp` giữ `failOn` mặc định `warning` (chốt 24/12), có thể từ chối vài JPEG từ máy ảnh.
- Khác: lỗi `listen` và tắt êm, `res.headersSent`, seed chặn production; `seed/`, `tests/` chưa được `build` kiểm kiểu (thiếu `@types/supertest`); thiếu test `/api/health`, 404 route lạ, nhánh 500.
- OQ-1, OQ-2 (chưa đối chiếu seed với PDF). Giả định chưa xác nhận: REQ-06, REQ-55, bảng Seams. Các mục "Chưa chốt" của ADR 0006.
- Web: `npm audit` báo `cross-spawn` (critical) và `minimatch` (low) trong cây phụ thuộc của eslint (có từ trước); chưa chạy `npm audit fix`.
- Stash: `stash@{0}` chứa file chưa track của sub-issue A; `stash@{1}` là WIP W06 cũ trên `dev`.

- Trigger append-only không chặn `TRUNCATE inspection_events` (chấp nhận, không code nào dùng).

## Mở phiên sạch
Nạp `docs/handoff.md`, `docs/product-spec.md`, ADR 0006, 0007, 0008, 0009, 0010, 0011, 0012, 0013 và `docs/api.md`. Theo `docs/context-map.md`.
