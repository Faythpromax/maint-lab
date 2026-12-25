# 0007 — Ghi chú lúc giao, route danh sách kỹ thuật viên, vị trí thiết bị tùy chọn

- **Ngày:** 2026-12-23
- **Trạng thái:** đang áp dụng (chốt theo plan MLB-15 đã duyệt)
- **Nguồn:** plan `_bmad-output/plan-mlb-15-sub-issue-b-assets-inspections.md`; OQ-4 trong `docs/product-spec.md`
- **Phạm vi:** `server/`
- **Thay thế:** không có. Bổ sung cho [0006](0006-backend-express-postgres.md).

## Quyết định
1. Ghi chú của quản lý lúc giao phiếu lưu ở `inspections.note` (`text NOT NULL DEFAULT ''`, tối đa 2000 ký tự). Đây chỉ là một nửa OQ-4; chỗ lưu ghi chú của kỹ thuật viên lúc nộp chốt sau ở [0009](0009-ghi-chu-nop-va-gioi-han-anh.md).
2. Thêm `GET /api/technicians` (chỉ quản lý), trả `{id, name, email}`, để màn giao phiếu có UUID điền vào `assignedTo`. Route này chưa có trong bảng ở mục 6 của ADR 0006.
3. Vị trí thiết bị là tùy chọn khi tạo; thiếu thì lưu `''` (cột vẫn `NOT NULL`).

## Lý do
- Ghi chú lúc giao thuộc về phiếu, một giá trị, không đổi theo trạng thái: một cột là đủ.
- `POST /api/inspections` nhận UUID kỹ thuật viên, nên client phải có cách lấy danh sách mà không lộ cột khác của `users`.

## Hệ quả
- Web phải gửi `assignedTo` là UUID khi nối API.
- Client hiển thị phải chấp nhận `location` rỗng.

## Khi nào đổi
Khi chốt ghi chú lúc nộp mà cần gộp hai loại ghi chú, hoặc khi có API quản lý người dùng thay cho `GET /api/technicians`. Khi đổi: thêm ADR mới.
