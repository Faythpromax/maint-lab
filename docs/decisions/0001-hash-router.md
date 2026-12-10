# 0001 — Router theo location.hash, không dùng thư viện router

- **Ngày:** 2026-12-06
- **Trạng thái:** đã thay thế bởi [0002](0002-react-router.md) (2026-12-06)
- **Nguồn:** `web/src/App.tsx` (comment "Router tối giản theo location.hash"), `docs/handoff.md` mục Quyết định
- **Phạm vi:** `web/` (bản mock). Không áp dụng cho desktop/mobile.

## Quyết định
Dùng `location.hash` (`#/devices`, `#/tickets/new?device=TB-001`) và một hàm `go()` trong `App.tsx`. Không cài `react-router`.

## Lý do
Chỉ có vài route, chưa cần lồng route hay loader. Tránh thêm dependency cho bản mock.

## Khi nào đổi
Khi có route lồng nhau, tham số đường dẫn phức tạp (W04/W07) hoặc cần chuyển trang có hiệu ứng. Khi đổi: thêm ADR mới, ghi `Thay thế 0001` ở đây và đổi trạng thái thành "đã thay thế".

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu quyết định bị bỏ thì đổi trạng thái, không xóa lịch sử.
