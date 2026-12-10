# 0002 — Dùng React Router (BrowserRouter) thay cho router tự viết

- **Ngày:** 2026-12-06
- **Trạng thái:** đang áp dụng
- **Nguồn:** yêu cầu của chủ dự án ("làm giống project thật"); `web/src/main.tsx`, `web/src/App.tsx`
- **Phạm vi:** `web/`. Không áp dụng cho desktop/mobile.
- **Thay thế:** [0001](0001-hash-router.md)

## Quyết định
Cài `react-router` (^7) và bọc `<App />` bằng `<BrowserRouter>`. URL là đường dẫn thật (`/devices`, `/tickets/new?device=TB-001`), không còn `#/`. Điều hướng dùng `Link`/`NavLink`/`useNavigate`; bảo vệ route bằng layout route trong `App.tsx`.

## Lý do
Giống cách dự án thật làm, có sẵn route lồng nhau, `NavLink` và tham số đường dẫn cho W04/W07.

## Hệ quả
- Server phải trả `index.html` cho mọi đường dẫn (Vite dev/preview đã làm).
- Component dùng `Link`/`useNavigate` phải render trong router (test cần `MemoryRouter`).
- `?fail=network|session` của mock API chỉ có tác dụng trên URL đang mở, mất khi chuyển trang.

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu bỏ thì đổi trạng thái và thêm ADR mới, không xóa lịch sử.
