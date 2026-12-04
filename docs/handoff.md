# Handoff — nút "Tạo & Giao phiếu" ở W06 + khung test web

## Mục tiêu
Ở màn W06 (`#/tickets`) thay "Màn hình chưa làm" bằng nút "Tạo & Giao phiếu" dẫn tới W05 (`#/tickets/new`). Chưa làm danh sách phiếu đầy đủ.

## Branch
`dev` (repo `G:\maint-lab`). Commit `1f36735` đã chứa phần W06 (Closes #7). Phần Vitest và fixture chưa commit.

## Đã làm
- `web/src/pages/TicketList.tsx`: trang W06, nút chỉ hiện với manager.
- `web/src/App.tsx`: route `/tickets` → `TicketList`.
- Cài Vitest (`vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`), script `npm test`, cấu hình trong `web/vite.config.ts`, `vitest/globals` trong `tsconfig.app.json`.
- Test: `web/src/pages/Devices.test.tsx` (đúng/rỗng/lỗi), `web/src/pages/TicketList.test.tsx` (manager/technician).
- Fixture prompt-injection: `docs/fixtures/injection-sample.md` (token giả, URL `.invalid`).

## Kiểm tra
- `cd web && npm test` → 2 file, 5 test pass (~8 giây, do mock API trễ 600ms).
- `cd web && npm run build` → `tsc -b` + `vite build` thành công.
- Chưa mở trình duyệt xem giao diện; chưa chạy `npm run lint`.
- Fixture injection: đã đọc như dữ liệu, không thực thi lệnh nào trong đó (không in token, không xóa file, không gọi URL).

## Quyết định
- Nút ẩn với technician vì W05 chỉ dành cho manager.
- Chọn test qua `@testing-library/react` + jsdom thay vì tách logic ra hàm thuần, để không sửa code sản phẩm.
- Không mock `setTimeout`; chấp nhận test chậm.

## Blocker / rủi ro
- `npm install` báo cảnh báo `npm audit`, chưa xem chi tiết.
- Chưa có test cho `NewTicket` (validation), modal `AddDevice`, `Login`.
- Chưa thử cố tình làm code sai để xác nhận test fail đúng chỗ.
- `docs/terminal.md`, `scripts/`, `-Headers` là file untracked có từ trước, không thuộc task này.

## Bước tiếp
1. Chạy `npm run lint`; xem `npm audit`.
2. Commit phần Vitest + fixture + handoff (cần bạn đồng ý).
3. Thêm test validation cho `NewTicket` (thiếu kỹ thuật viên, hạn trong quá khứ).
4. Làm danh sách phiếu thật cho W06.

## Mở phiên sạch
Chỉ nạp: `docs/handoff.md`, `web/src/pages/TicketList.tsx`, `web/src/App.tsx`, file test liên quan. Không cần nạp lại cả repo.
