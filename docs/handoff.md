# Handoff — Backend dùng chung và web (bài 11), làm nốt sub-issue B (MLB-15)

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Trạng thái
- Branch `feature/mlb-13-backend-dung-chung-va-web-nghiep` (issue chính MLB-13), baseline `02ea8aa`. Sub-issue làm thẳng trên nhánh này, commit ghi mã sub-issue. Phần đầu của MLB-15 đã commit, chưa push.
- Sub-issue A đã merge (PR #20). Phần đầu sub-issue B (MLB-15: đọc, tạo) đã code và review xong, ADR 0007.
- Có: `GET/POST /api/assets`, `GET /api/technicians`, `GET/POST /api/inspections`, `GET /api/inspections/:id`, migration `002`, `pool.on("error")`. `web/` vẫn dùng mock.
- Kiểm (23/12): `npm test` 43/43, `npm run build` exit 0, `npm run migrate` áp dụng `002` lên DB thật đã seed, lần hai không có migration mới. Chưa gọi thử qua server thật trên cổng 3000.

## Phạm vi sub-issue (chốt 23/12, theo bài 11)
- **B (MLB-15) — API nghiệp vụ và ảnh, bước 5, 6, 8.** Lệnh start/submit/approve/reject; upload và đọc ảnh; `LIMIT` cho danh sách; test quyền; `docs/api.md` hoặc HTTP collection; README cài DB.
- **C (MLB-16, cần xác nhận mã) — web thật và HTTPS, bước 7, 9, 10.** Phụ thuộc A, B. W01–W07 gọi API, QR chỉ chứa mã, giữ `ApiErrorKind` cũ, trạng thái theo `docs/screens.md`, nút Thử lại; chốt OQ-3 bằng ADR trước khi nối (đề xuất: giữ 5 loại cũ, thêm loại cho 404/409/422); dữ liệu và ảnh còn sau restart; giới hạn số lần đăng nhập rồi `tailscale serve 3000` (không Funnel), thử `/api/health` từ Android qua 4G; log test, video, Excel.

## Làm tiếp: phần còn lại của B
Nên chia hai lượt `bmad-build`:

**Lượt 1 — start và ảnh**
- `POST /api/inspections/:id/start`: chỉ người được giao (người khác 404, manager 403), `assigned` → `in_progress`, `expectedRevision` + `requestId` (REQ-16, 29, 64, 82). Dựng phần chung cho 4 action: transaction, khóa dòng, `action_receipts`, event; tách `services/`.
- `POST /api/inspections/:id/photos`: kiểm quyền trước multer; chỉ khi `in_progress` (409); ≤ 5 MiB (413); JPEG/PNG kiểm magic bytes và MIME (422); server đặt `storage_key`, lưu ngoài web root (thêm vào `.gitignore`); lưu `brightness` 0–255, `analysis_version`; tăng `revision`; gửi lại cùng `requestId` không tạo ảnh trùng (REQ-20, 25, 64, 67, 69, 76).
- `GET /api/photos/:id/content`: có auth, không quyền thì 404, không phát file công khai (REQ-66). Chi tiết phiếu trả thêm danh sách ảnh, mới nhất trước, kèm người tải (REQ-37, 38).

**Lượt 2 — submit, approve, reject và phần còn lại**
- submit: cần ảnh hợp lệ từ lần trả lại gần nhất (422); lưu ghi chú nộp (REQ-21, 23, 27; chốt OQ-4).
- approve/reject: chỉ manager (403), chỉ từ `submitted` (409), reject bắt buộc lý do (422), `approved` không sửa được; đúng một event (REQ-30–35, 39–41, 73).
- `PATCH /api/assets/:id` sửa tên, vị trí (REQ-06, còn là giả định).
- Danh sách có `LIMIT` trần, phiếu sắp `due_at, id` (R05).
- README (`maint_app`, database, `.env`, `migrate`, `seed`) và `docs/api.md`.
- Test: ID phiếu người khác, body sai, file sai, gửi lặp, 409 theo trạng thái; luồng giao → start → ảnh → submit → approve đúng actor/time.

Cách làm: mỗi dòng ma trận I/O có test viết và thấy fail trước khi viết route. Test ghi DB dùng `resetDb()` (`server/tests/db.ts`). Route POST mới tự gắn `jsonBody` sau kiểm quyền (xem `app.ts`).

Đã chốt: `revision` tăng khi đổi trạng thái **hoặc nhận ảnh** (REQ-64). Còn mở: ảnh có sinh event không; giới hạn số ảnh; chỗ lưu ghi chú lúc nộp (OQ-4).

Sửa kèm khi đụng tới (từ review): `GET /api/me` với `sub` không phải UUID trả 500; đọc phiếu và event trong một lần để không lệch `revision`; thứ tự event theo `now()` là giờ bắt đầu transaction.

## Tồn đọng
- `JWT_EXPIRES_IN` chưa kiểm định dạng (`3600` cho token sống 3 giây); `JWT_SECRET` mới đòi 16 ký tự, chưa từ chối chuỗi mẫu `<...>`.
- Login: `trim()` email, giới hạn độ dài mật khẩu và số lần thử (bắt buộc trước khi mở HTTPS), `bearer` chữ thường; lỗi 4xx lạ của body-parser cũng trả 500.
- Thiết bị, phiếu: chưa có phân trang, lọc phía server. Tạo phiếu không idempotent: mất phản hồi rồi Thử lại nhận 409 (xử lý ở W05).
- Charset/`Content-Encoding` lạ có thể trả 500.
- Khác: lỗi `listen` và tắt êm, `res.headersSent`, seed chặn production; `seed/`, `tests/` chưa được `build` kiểm kiểu (thiếu `@types/supertest`); thiếu test `/api/health`, 404 route lạ, nhánh 500.
- ADR 0006 còn nói `compose.yaml`/Docker, thực tế dùng native.
- OQ-1, OQ-2 (chưa đối chiếu seed với PDF), OQ-3 (mã lỗi → `ApiErrorKind`). Giả định chưa xác nhận: REQ-06, REQ-55, bảng Seams. Các mục "Chưa chốt" của ADR 0006.
- Web: W02, W04, W07 còn `Placeholder`; `dueNote` so UTC với giờ địa phương; chưa chạy tay W06.
- Stash: `stash@{0}` chứa plan sub-issue A (chưa track); `stash@{1}` là WIP W06 cũ trên `dev`.

- `AGENTS.md` còn mô tả `server/` chỉ có health, login, `/api/me` (`_bmad-output/deferred-work.md`).
- Trigger append-only không chặn `TRUNCATE inspection_events` (chấp nhận, không code nào dùng).

## Mở phiên sạch
Nạp `docs/handoff.md`, `docs/product-spec.md`, ADR 0006, 0007. Theo `docs/context-map.md`.
