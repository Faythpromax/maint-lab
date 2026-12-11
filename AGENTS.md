# MaintenanceLab

Web quản lý thiết bị & bảo trì (React 19 + TypeScript + Vite). Chỉ có web mock, chưa có backend/desktop/mobile.

## Cấu trúc
- `web/src/App.tsx`: route (React Router, `BrowserRouter` ở `main.tsx`), phiên trong `sessionStorage`, phân quyền route.
- `web/src/pages/`: một file một màn (Login W01, Devices W03, NewTicket W05, TicketList W06).
- `web/src/mock/`: `api.ts` (API giả, trễ 600ms, `?fail=network|session`), `data.ts` (dữ liệu demo).
- `web/src/components/Layout.tsx`: khung chung.
- `docs/`: `screens.md` (danh mục màn), `handoff.md` (trạng thái task), `decisions/` (quyết định dài hạn), `context-map.md`.
- `design/screens/`: ảnh thiết kế theo ID màn.
- `scripts/`: mock lỗi cho bước 05, không thuộc web.

## Lệnh kiểm (chạy trong `web/`)
- `npm run build`: `tsc -b` + `vite build`.
- `npm run lint`
- `npm run dev -- --host 127.0.0.1 --port 5173`

## Quy ước
- Màn mới đặt tên theo ID trong `docs/screens.md`; quyền thật kiểm ở `mock/api.ts`, ẩn nút chỉ là phụ.
- Không thêm thư viện khi chưa hỏi.
- Trạng thái task ghi ở `docs/handoff.md`; quyết định dài hạn ghi ở `docs/decisions/`.
