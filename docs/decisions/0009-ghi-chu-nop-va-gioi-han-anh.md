# 0009 — Chỗ lưu ghi chú nộp và giới hạn ảnh theo lượt

- **Ngày:** 2026-12-24
- **Trạng thái:** đang áp dụng
- **Nguồn:** `docs/product-spec.md` (REQ-20, 21, 23, 28, 36); OQ-4
- **Phạm vi:** `server/`
- **Thay thế:** mục 6 của [0008](0008-idempotency-va-luu-anh.md) (giới hạn 20 ảnh cả đời phiếu). Các mục khác của 0008 giữ nguyên.

## Quyết định
1. Ghi chú lúc nộp lưu ở `reason` của event `submitted` (đã trim, tối đa 2000 ký tự, trống thì `null`). Không thêm cột, không cần migration.
2. "Ảnh tính được" là ảnh tải sau lần trả lại gần nhất (event `submitted → in_progress`), hoặc mọi ảnh nếu chưa bị trả lại. Nộp cần ít nhất một ảnh tính được.
3. Mỗi lượt tối đa 20 ảnh tính được, mỗi ảnh tối đa 5 MiB.

## Lý do
- Giới hạn cả đời phiếu làm phiếu đủ 20 ảnh bị trả lại không nộp lại được.
- Event đã append-only và gắn đúng người, thời điểm, nên giữ được ghi chú của từng lượt.

## Hệ quả
- Ghi chú nộp hiện tại là `reason` của event `to = 'submitted'` mới nhất; sau khi bị trả lại, đó là ghi chú của lượt trước.
- Lý do trả lại lấy từ event `submitted → in_progress`, không lấy "event cuối có reason"; chỉ hiện khi phiếu `in_progress` (REQ-28).
- API trả mọi ảnh và không đánh dấu lượt. Ảnh được tính khi `createdAt` muộn hơn event `submitted → in_progress` mới nhất (chưa bị trả lại thì tính mọi ảnh). API chỉ trả đến mili giây, nên client dùng quy tắc này để gợi ý nút Nộp; server vẫn quyết định (422 `photo_required`).
- Tổng số ảnh mỗi phiếu không còn trần.
- `action_receipts` lưu cả chi tiết phiếu nên mỗi bản ghi lớn dần theo số lượt.

## Khi nào đổi
Khi cần sửa ghi chú độc lập với việc nộp, hoặc dung lượng ảnh cần có trần. Khi đổi: thêm ADR mới.
