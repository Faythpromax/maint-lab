# MaintenanceLab

Web quản lý thiết bị & bảo trì (React 19 + TypeScript + Vite) dùng mock, kèm `server/` (Express + PostgreSQL, ADR 0006) có health, login, `/api/me`, thiết bị, phiếu (xem, tạo, bắt đầu, nộp, duyệt, trả lại) và ảnh; hợp đồng ở `docs/api.md`. `web/` chưa gọi API này. Chưa có desktop/mobile.

## Cấu trúc
- `web/src/App.tsx`: route (React Router, `BrowserRouter` ở `main.tsx`), phiên trong `sessionStorage`, phân quyền route.
- `web/src/pages/`: một file một màn (Login W01, Devices W03, NewTicket W05, TicketList W06).
- `web/src/mock/`: `api.ts` (API giả, trễ 600ms, `?fail=network|session`), `data.ts` (dữ liệu demo).
- `web/src/components/Layout.tsx`: khung chung.
- `server/`: API Express + PostgreSQL. `src/app.ts` (createApp), `routes/`, `services/` (transaction của lệnh ghi, lưu ảnh), `middleware/`, `db/`; ảnh tải lên ở `uploads/` (`UPLOAD_DIR`, không commit); `migrations/*.sql`, `seed/seed.ts`, `tests/`; `.env` từ `.env.example` (không commit).
- `docs/`: `screens.md` (danh mục màn), `handoff.md` (trạng thái task), `api.md` (hợp đồng API), `decisions/` (quyết định dài hạn), `context-map.md`.
- `design/screens/`: ảnh thiết kế theo ID màn.
- `scripts/`: mock lỗi cho bước 05, không thuộc web.

## Lệnh kiểm (chạy trong `web/`)
- `npm run build`: `tsc -b` + `vite build`.
- `npm run lint`
- `npm run dev -- --host 127.0.0.1 --port 5173`

## Lệnh kiểm backend (chạy trong `server/`)
- `npm run build`, `npm test` (chạy trên DB `maintenance_lab_test`), `npm run migrate`, `npm run seed`

## Quy ước
- Màn mới đặt tên theo ID trong `docs/screens.md`; quyền thật kiểm ở server (`server/`; phía web hiện là `mock/api.ts`), ẩn nút chỉ là phụ.
- Không thêm thư viện khi chưa hỏi.
- Trạng thái task ghi ở `docs/handoff.md`; quyết định dài hạn ghi ở `docs/decisions/`.
