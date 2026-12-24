# 0010 — Trần số dòng và thứ tự của các danh sách

- **Ngày:** 2026-12-25
- **Trạng thái:** đang áp dụng
- **Nguồn:** mẫu R05 (truy vấn có giới hạn số dòng); mục "Phân trang danh sách" còn chưa chốt của ADR 0006; plan `_bmad-output/plan-mlb-15-limit-patch-assets-docs.md`
- **Phạm vi:** `server/`
- **Thay thế:** không có. Bổ sung cho [0006](0006-backend-express-postgres.md).

## Quyết định
1. `GET /api/assets`, `/api/inspections`, `/api/technicians` trả tối đa 500 dòng (`LIST_LIMIT`). Client không chỉnh được.
2. Thứ tự: thiết bị theo `code`; kỹ thuật viên theo `email`; phiếu chưa duyệt trước, `approved` sau, trong mỗi nhóm theo `due_at` rồi `id`.
3. Lọc theo quyền người gọi trước khi cắt.
4. Danh sách bị cắt không báo gì: không có cờ hay tổng số.

## Lý do
- MVP nhỏ (10 thiết bị, 6 phiếu), chưa cần phân trang; trần chỉ chặn truy vấn phình vô hạn.
- Phiếu `approved` tích lũy mãi, nên xếp cuối để không đẩy việc còn phải làm ra khỏi danh sách.

## Hệ quả
- Nhận đủ 500 dòng nghĩa là có thể đã bị cắt: số đếm ở client chỉ là tối thiểu.
- Thứ tự phiếu đổi so với trước (`due_at, code`).
- Phiếu `approved` hạn muộn là phần bị cắt trước.

## Khi nào đổi
Khi một danh sách thật gần 500 dòng, hoặc khi màn cần xem phiếu đã duyệt cũ, tổng số chính xác, lọc phía server. Khi đó làm phân trang và ghi ADR mới.
