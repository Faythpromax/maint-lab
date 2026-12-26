# 0011 — Web gọi API thật và ánh xạ mã lỗi sang `ApiErrorKind`

- **Ngày:** 2026-12-25
- **Trạng thái:** đang áp dụng (chủ dự án chốt khi lập plan sub-issue C)
- **Nguồn:** OQ-3 trong `docs/product-spec.md`; `docs/api.md`; REQ-43; issue #19
- **Phạm vi:** `web/`
- **Thay thế:** không có. Bổ sung cho [0006](0006-backend-express-postgres.md).

## Quyết định
1. Giữ nguyên 5 loại `network`, `session`, `forbidden`, `credentials`, `duplicate`; thêm `notFound`, `conflict`, `invalid`.

| Server trả | `ApiErrorKind` |
|---|---|
| 401 `invalid_credentials` | `credentials` |
| 401 `unauthorized` | `session` |
| 403 | `forbidden` |
| 404 | `notFound` |
| 409 `duplicate` | `duplicate` |
| 409 mã khác | `conflict` |
| 413, 422 và 4xx còn lại | `invalid` |
| 5xx, không kết nối được, phản hồi không đọc được | `network` |

2. `ApiError` mang thêm `code` và `message` của server; màn hiện `message` cho `conflict` và `invalid`.
3. Web gọi đường dẫn cùng origin `/api/...`; Vite (dev và preview) proxy sang `http://127.0.0.1:3000`. Server không bật CORS.
4. Token và người dùng lưu trong `sessionStorage`; mọi lỗi `session` đưa về W01.
5. Thêm `qrcode` (kèm `@types/qrcode`) để sinh QR ở W04, và `vitest` để test lớp gọi API.

## Lý do
- Màn đang dựa vào 5 loại cũ; ép 404, 409, 422 vào đó thì báo sai nguyên nhân.
- Câu `message` của server đã là tiếng Việt và cụ thể hơn câu chung ở client.
- Proxy tránh phải cấu hình CORS cho một môi trường lab.

## Hệ quả
- Bỏ `web/src/mock/`, nên không còn `?fail=network|session`; thử lỗi mạng bằng cách tắt server.
- Bản build phục vụ bằng máy chủ tĩnh khác `vite preview` phải tự proxy `/api`.
- Token trong `sessionStorage` đọc được bằng JavaScript của trang; chấp nhận cho lab nội bộ.

## Khi nào đổi
Khi web được phát hành ngoài máy lab, hoặc khi cần cookie HttpOnly hay CORS. Khi đổi: thêm ADR mới.
