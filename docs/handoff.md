# Handoff — W06 danh sách phiếu

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Mục tiêu
Làm danh sách phiếu thật cho W06 (`design/screens/W06.html`, mục W06 trong `docs/screens.md`): lọc trạng thái/người nhận/quá hạn, quản lý thấy tất cả, kỹ thuật viên chỉ thấy phiếu của mình. Thiết kế: `docs/superpowers/specs/2026-12-12-w06-ticket-list-design.md`; plan: `docs/superpowers/plans/2026-12-12-w06-ticket-list.md`.

## Branch
`feature/w06-ticket-list` (tách từ `dev`), commit cuối `2def155`. Chưa commit: `web/src/mock/data.ts`, `web/src/mock/api.ts`, `web/src/pages/TicketList.tsx`, `web/src/App.tsx`, `docs/handoff.md`, `docs/superpowers/`, và các file đã chờ từ trước (`.gitignore`, `.claude/`, `docs/templates/`).

## Đã làm
- `web/src/mock/data.ts`: seed 6 phiếu P001–P006 (4 trạng thái, tech-a 4 phiếu, tech-b 2) và events; mốc giờ tính theo lúc tải trang. P003 (tech-b) cố ý quá hạn để lọc "quá hạn" có dữ liệu, lệch với thiết kế mẫu.
- `web/src/mock/api.ts`: `listTickets(actor)` lọc theo quyền ở "server", trả `TicketListItem` (kèm `createdAt/submittedAt/approvedAt` lấy từ events).
- `web/src/pages/TicketList.tsx` (W06): bảng phiếu, bộ lọc lưu trên URL (`status`, `assignee`, `overdue=1`), số đếm, "N/M phiếu", Làm mới; trạng thái loading/rỗng/lỗi + Thử lại; `session` → `onExpire`. Dòng và nút "Xem chi tiết" dẫn tới `/tickets/Pxxx`.
- `web/src/App.tsx`: route `/tickets` truyền `user` và `onExpire`.

## Kiểm tra
- `cd web && npm run build` → thành công. `npm run lint` → không lỗi, không cảnh báo (có một `eslint-disable` cho `useEffect` tải một lần). Chạy ngày 12/12.
- Chưa kiểm: chạy tay trên trình duyệt (manager, tech-a, tech-b, `?fail=network`, `?fail=session`, `?status=xyz`, tổ hợp lọc rỗng, Back từ `/tickets/P001` còn giữ bộ lọc, tạo phiếu W05 ra P007). Không có test tự động (đã bỏ Vitest).
- Review cả nhánh bằng một reviewer độc lập (12/12): không có Critical/Important, 6 Minor chưa sửa (xem Blocker / rủi ro). Reviewer chỉ đọc code, không chạy trình duyệt.

## Quyết định
- Server chỉ lọc theo quyền; lọc theo trạng thái/người nhận/quá hạn ở client, lưu trên URL. Khi có backend thật và phân trang thì chuyển phần lọc sang server, giữ chữ ký `listTickets`.
- Giá trị lạ trên URL coi như không lọc; kỹ thuật viên bỏ qua `assignee` trên URL.
- Quá hạn = chưa `submitted`/`approved` và `dueAt` đã qua.

## Blocker / rủi ro
- Phiếu mới tạo ở W05 giờ là P007 (không còn P001 như kịch bản SC01 cũ).
- W07 (`/tickets/Pxxx`) vẫn là `Placeholder`; W02, W04 cũng vậy. Hết phiên ở W03 chưa xử lý.
- Dữ liệu mock mất khi tải lại trang; mốc giờ seed đổi mỗi lần tải.
- Minor từ review, chưa sửa: (1) `TicketList.tsx` `dueNote` so `submittedAt > dueAt` bằng chuỗi, mà `dueAt` của W05 là giờ địa phương không có `Z` còn seed là UTC; đổi sang `Date.parse` trước khi làm luồng nộp, và thiếu `submittedAt` đang mặc định ghi "trước hạn". (2) `span` làm tròn xuống (47 giờ → "1 ngày"). (3) Banner lỗi luôn ghi "Không kết nối được máy chủ", kể cả `forbidden`. (4) đã xử lý: nhánh "Chưa có phiếu nào" đã ghi vào `screens.md` (W06). (5) Dòng phụ cột mã phiếu chỉ hiện "Tạo", nhãn kỹ thuật viên là `tên - N phiếu` (khác mẫu plan). (6) `docs/scenarios.md` SC01 bước 3 giữ "Tạo P001" (chủ dự án quyết định, không sửa); mock có seed nên phiếu mới là P007, SC01 chỉ đúng khi hệ thống rỗng.
- `stash@{0}` còn giữ `docs/fixtures/injection-sample.md`, `docs/terminal.md`, `scripts/mock-errors.mjs`. `npm audit` chưa xem.

## Bước tiếp
1. Chạy tay các ca trong mục Kiểm tra và ghi kết quả thật.
2. Các Minor còn lại (1, 2, 3, 5) chủ dự án quyết định chưa sửa; xử lý mục 1 trước khi làm luồng nộp.
3. Commit và mở PR từ `feature/w06-ticket-list` (dùng skill `prepare-pr`); làm W07 để nút "Xem chi tiết" có đích.

## Mở phiên sạch
Nạp: `docs/handoff.md`, `web/src/pages/TicketList.tsx`, `web/src/mock/api.ts`. Theo `docs/context-map.md`.
