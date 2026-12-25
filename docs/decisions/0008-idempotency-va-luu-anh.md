# 0008 — Idempotency cho lệnh ghi phiếu và cách lưu ảnh

- **Ngày:** 2026-12-23
- **Trạng thái:** đang áp dụng (duyệt cùng plan lượt 1 của MLB-15, 2026-12-24), trừ mục 6 được [0009](0009-ghi-chu-nop-va-gioi-han-anh.md) thay
- **Nguồn:** `docs/product-spec.md` (REQ-20, 25, 32, 64, 67, 69, 73, 76); PDF bài 11 và mẫu R05; mục "Chưa chốt" của ADR 0006
- **Phạm vi:** `server/`
- **Thay thế:** không có. Bổ sung cho [0006](0006-backend-express-postgres.md).

## Quyết định
1. Lệnh ghi trên phiếu chạy trong một transaction và khóa dòng phiếu (`SELECT ... FOR UPDATE`).
2. Khóa idempotency là `(người dùng, hành động, requestId)` trong `action_receipts`, kèm SHA-256 của nội dung (gồm ID phiếu). Cùng khóa và cùng nội dung trả lại kết quả đã lưu; khác nội dung trả 409 `request_id_reused`. Chỉ lưu khi lệnh thành công.
3. Thứ tự kiểm: quyền → dữ liệu → bản ghi idempotency → `expectedRevision` → trạng thái.
4. Upload cần `requestId`, không cần `expectedRevision` (REQ-64 chỉ đòi cho Bắt đầu, Nộp, Duyệt, Trả lại). Upload tăng `revision` và trả `revision` mới.
5. Upload không sinh event; lịch sử chỉ gồm đổi trạng thái. Người tải và thời điểm nằm ở `photos`.
6. Mỗi phiếu tối đa 20 ảnh, mỗi ảnh tối đa 5 MiB.
7. Chỉ nhận JPEG và PNG: kiểm MIME, magic bytes, rồi giải mã toàn bộ bằng `sharp` (tối đa 64 triệu điểm ảnh); lưu `width`, `height`. File lưu đúng byte nhận được, không mã hóa lại.
8. File lưu ở `UPLOAD_DIR` (mặc định `server/uploads/`, không commit), tên do server sinh; chỉ đọc qua `GET /api/photos/:id/content` có kiểm quyền.

## Lý do
- Khóa dòng làm hai lần bấm đồng thời chạy lần lượt, nên lần sau thấy bản ghi idempotency.
- Checklist R05 đòi xử lý lỗi giải mã ("decoder errors"); chỉ kiểm phần đầu file thì ảnh cụt vẫn được tính là hợp lệ khi nộp phiếu.

## Hệ quả
- Thêm dependency native `sharp`; mỗi lần upload tốn thêm CPU và RAM để giải mã.
- Ảnh mà bộ giải mã chỉ cảnh báo cũng bị từ chối, có thể gặp với vài JPEG từ máy ảnh.
- Server dừng giữa lúc ghi file và commit có thể để lại file mồ côi; chưa dọn tự động.
- Sau mỗi lần upload, client phải dùng `revision` mới cho lệnh Nộp.
- Sao lưu phải gồm cả database và `UPLOAD_DIR`.
- `action_receipts` chưa có hạn xóa.
- `COMMIT` không rõ kết quả (mất kết nối) thì giữ file, có thể thành file mồ côi; server từ chối `COMMIT` thì xóa file.
- Gửi lại một lệnh trả về ảnh chụp cũ; sau khi thử lại, client nên tải lại phiếu.

## Khi nào đổi
Khi đưa lên Internet thật, chuyển sang kho đối tượng, hoặc cần xử lý lại ảnh (xóa EXIF, resize). Khi đổi: thêm ADR mới.
