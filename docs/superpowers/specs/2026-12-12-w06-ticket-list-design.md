# W06 — Danh sách phiếu thật (thiết kế ngắn)

Nguồn: `docs/screens.md` mục W06, `design/screens/W06.html`.

## Mục đích
Quản lý và kỹ thuật viên xem, lọc danh sách phiếu. Mock phải demo được cả hai vai trò, các bộ lọc và các trạng thái loading/rỗng/lỗi.

## Mục tiêu / không làm
- Làm: bảng phiếu, lọc trạng thái/người nhận/quá hạn, số đếm theo trạng thái và người nhận, "N/M phiếu", nút Làm mới, các trạng thái loading/rỗng/lỗi.
- Không làm: W07 (dòng phiếu chỉ dẫn tới `/tickets/Pxxx`, vẫn là `Placeholder`), thêm trạng thái ngoài đặc tả, phân trang, thư viện mới.
- Điều không được phá: kỹ thuật viên không thấy phiếu người khác kể cả khi đoán ID; lỗi `session` về W01; giữ nguyên `ApiErrorKind`.

## Các hướng đã cân nhắc
1. Lọc trong state, server lọc theo bộ lọc: gần backend thật nhưng mỗi lần đổi bộ lọc trễ 600ms, số đếm phải gọi thêm, mất bộ lọc khi quay lại từ W07.
2. **Chọn.** Server chỉ lọc theo quyền; lọc ở client, lưu trên URL. Có số đếm ngay, giữ bộ lọc khi quay lại.
3. Như 2 nhưng chỉ trong state: mất bộ lọc khi sang W07.
Lý do chọn 2: dữ liệu nhỏ; quyền vẫn do server kiểm. Khi có backend thật và phân trang, chuyển phần lọc sang server, `listTickets` giữ chữ ký.

## Thiết kế
- `mock/api.ts`: thêm `listTickets(actor)`. Gọi `call()`; manager nhận toàn bộ, technician chỉ nhận phiếu có `assigneeId === actor.id`.
- `mock/data.ts`: seed 6 phiếu P001–P006 theo `W06.html` (4 trạng thái, 2 kỹ thuật viên, 4 phiếu của tech-a, 2 của tech-b). `dueAt` tính theo "bây giờ" lúc tải module (còn vài ngày, hôm nay còn vài giờ, đã nộp/duyệt trước hạn, ít nhất một phiếu quá hạn) để lọc quá hạn luôn có dữ liệu. Thêm event tạo/nộp/duyệt tương ứng. Đủ 6 thiết bị đã có; `createTicket` dùng `tickets.length + 1` nên phiếu mới là P007.
- Ngày tạo/nộp/duyệt lấy từ `events`, không thêm trường vào `Ticket`.
- "Quá hạn" = chưa `submitted`/`approved` và `dueAt` < bây giờ.
- `pages/TicketList.tsx`: nhận `user` và `onExpire` (như `NewTicket`); lọc bằng `useSearchParams` (`status`, `assignee`, `overdue=1`). Kỹ thuật viên không có ô lọc người nhận. Lỗi `session` → `onExpire`; `network`/`forbidden` → banner kèm Thử lại. Rỗng khi lọc → báo rõ và gợi ý bỏ lọc. Nút "Tạo & Giao phiếu" giữ như cũ, chỉ manager.
- `App.tsx`: truyền `user` và `onExpire` cho `TicketList`.
- Cập nhật `docs/handoff.md` cuối task; không đổi `docs/screens.md`.

## Việc của người làm
Văn bản tiếng Việt cho nhãn/số đếm/mô tả hạn theo mẫu thiết kế; style dùng lại class có sẵn trong `App.css`, chỉ thêm class còn thiếu.

## Kiểm tra
Không có test tự động (đã bỏ Vitest). Kiểm bằng `npm run build`, `npm run lint` và chạy tay: manager, tech-a, tech-b, `?fail=network`, `?fail=session`, lọc rỗng, quay lại từ `/tickets/P001` còn giữ bộ lọc.
