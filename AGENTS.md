# MaintenanceLab

Web quản lý thiết bị & bảo trì (React 19 + TypeScript + Vite) gọi API của `server/` (Express + PostgreSQL, ADR 0006): health, login, `/api/me`, thiết bị, phiếu (xem, tạo, bắt đầu, nộp, duyệt, trả lại) và ảnh; hợp đồng ở `docs/api.md`. `web/` làm W01–W07 (ADR 0011). Chưa có desktop/mobile.

## Cấu trúc
- `web/src/App.tsx`: route (React Router, `BrowserRouter` ở `main.tsx`), phiên trong `sessionStorage`, phân quyền route.
- `web/src/pages/`: một file một màn (Login W01, Overview W02, Devices W03, DeviceDetail W04, NewTicket W05, TicketList W06, TicketDetail W07).
- `web/src/api.ts`: lớp gọi API, kiểu dữ liệu, ánh xạ lỗi (ADR 0011), test ở `api.test.ts`; `useLoad.ts` (tải, Thử lại, hết phiên), `format.ts`.
- `web/src/components/`: `Layout.tsx` (khung chung), `Feedback.tsx` (báo lỗi tải), `Icons.tsx` (icon SVG), `StatusBadge.tsx` (badge trạng thái phiếu).
- `server/`: API Express + PostgreSQL. `src/app.ts` (createApp), `routes/`, `services/` (transaction của lệnh ghi, lưu ảnh), `middleware/`, `db/`; ảnh tải lên ở `uploads/` (`UPLOAD_DIR`, không commit); `migrations/*.sql`, `seed/seed.ts`, `tests/`; `.env` từ `.env.example` (không commit).
- `docs/`: `screens.md` (danh mục màn), `handoff.md` (trạng thái task), `api.md` (hợp đồng API), `decisions/` (quyết định dài hạn), `context-map.md`.
- `design/screens/`: ảnh thiết kế theo ID màn.
- `scripts/`: mock lỗi cho bước 05, không thuộc web.

## Lệnh kiểm (chạy trong `web/`)
- `npm run build`: `tsc -b` + `vite build`.
- `npm run lint`
- `npm test`: `vitest`, không cần server.
- `npm run dev -- --host 127.0.0.1 --port 5173` (cần server chạy ở cổng 3000)

## Lệnh kiểm backend (chạy trong `server/`)
- `npm run build`, `npm test` (chạy trên DB `maintenance_lab_test`), `npm run migrate`, `npm run seed`

## Quy ước
- Màn mới đặt tên theo ID trong `docs/screens.md`; quyền thật kiểm ở server (`server/`), ẩn nút chỉ là phụ.
- Không thêm thư viện khi chưa hỏi.
- Trạng thái task ghi ở `docs/handoff.md`; quyết định dài hạn ghi ở `docs/decisions/`.
