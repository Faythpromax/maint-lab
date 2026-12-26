# 0013 — Lọc danh sách phiếu theo thiết bị

- **Ngày:** 2026-12-27
- **Trạng thái:** đang áp dụng
- **Nguồn:** `server/src/routes/inspections.ts`; `server/tests/lists.test.ts`; `docs/api.md`; plan `docs/superpowers/plans/2026-12-27-web-sua-ton-dong.md`
- **Phạm vi:** `server/`, `web/` (W04)
- **Thay thế:** không có. Bổ sung cho [0010](0010-tran-danh-sach.md).

## Quyết định
`GET /api/inspections` nhận thêm query `assetId` (UUID, không bắt buộc). Server lọc theo quyền và theo thiết bị rồi mới cắt 500 dòng; thứ tự giữ như 0010. Giá trị sai định dạng hoặc lặp tham số nhận 422 `invalid_input`. W04 tải phiếu bằng tham số này.

## Lý do
W04 trước đây tải danh sách chung rồi lọc ở web, nên khi danh sách bị cắt thì lịch sử và số phiếu của thiết bị bị thiếu mà không báo.

## Phương án khác
Theo plan, không có ghi chép thảo luận nào khác.
- **Phân trang đầy đủ:** giải quyết cả W02 và W06, đổi lại phải đổi hợp đồng và các màn dùng danh sách.
- **Chỉ hiện "500+" ở web:** không đổi server, nhưng W04 vẫn không xem được phiếu bị cắt.

## Hệ quả
- Một thiết bị có trên 500 phiếu vẫn bị cắt.
- Số đếm ở W02 và W06 vẫn chỉ là tối thiểu.
- Server cũ bỏ qua `assetId`, nên W04 vẫn lọc lại theo thiết bị ở web.

## Khi nào đổi
Khi làm phân trang theo mục "Khi nào đổi" của 0010. Khi đó thêm ADR mới. 0010 dự kiến làm phân trang khi cần lọc phía server; ở đây chỉ thêm một bộ lọc vì W04 chỉ cần phiếu của một thiết bị.
