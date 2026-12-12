# Handoff — web MaintenanceLab (W01, W03, W05, W06) + context bước 08

## Mục tiêu
Dựng web mock bằng React + TypeScript + Vite cho các màn quản lý: đăng nhập (W01), danh sách thiết bị (W03), tạo & giao phiếu (W05), danh sách phiếu (W06, mới có nút tạo phiếu). Dữ liệu giả nằm trong `web/src/mock`, chưa có backend. Song song làm bước 08 của checklist: context, ADR, Context7, benchmark token.

## Branch
`dev` (repo `G:\maint-lab`).

## Đã làm
- `web/src/App.tsx`: route bằng React Router (`BrowserRouter` bọc trong `main.tsx`, layout route làm guard); phiên lưu trong `sessionStorage`. Chưa đăng nhập hoặc hết phiên thì về W01 (kèm thông báo hết hạn). Sau đăng nhập: manager → `/overview` (W02), technician → `/tickets`. `/devices` và `/tickets/new` chỉ cho manager; `/tickets` → `TicketList`; đường dẫn khác hiện `Placeholder` ("Màn hình chưa làm" hoặc "Không có quyền truy cập").
- `web/src/pages/Login.tsx` (W01): form email/mật khẩu; trạng thái loading, sai thông tin (giữ email, xóa mật khẩu), mất kết nối (nút Thử lại), hết phiên. Chặn bấm đôi khi đang gửi.
- `web/src/pages/Devices.tsx` (W03): tải danh sách, tìm theo mã/tên/vị trí; các trạng thái lỗi API (Thử lại), đang tải (skeleton), rỗng, không có kết quả. Modal `AddDevice`: kiểm tra mã/tên, báo trùng mã ngay tại ô, giữ dữ liệu khi lỗi. Chưa có sửa thiết bị.
- `web/src/pages/NewTicket.tsx` (W05): chọn thiết bị (nhận `?device=` từ URL), chọn kỹ thuật viên, hạn hoàn thành (phải sau hiện tại), ghi chú. Chỉ báo "Đã giao phiếu" khi mock API xác nhận; lỗi `session` đẩy về W01, `forbidden`/mạng hiện banner Thử lại.
- `web/src/pages/TicketList.tsx` (W06): tiêu đề + nút "Tạo & Giao phiếu" → `/tickets/new`, chỉ hiện với manager. Chưa có danh sách phiếu.
- Mock: `web/src/mock/api.ts` (trễ 600ms, `?fail=network|session` để ép lỗi, server mock tự kiểm quyền khi tạo phiếu), `web/src/mock/data.ts`; khung chung `web/src/components/Layout.tsx` (`NavLink`).
- Bước 08, phần context: `AGENTS.md` (cấu trúc repo, lệnh kiểm), `CLAUDE.md` (hướng đi, quy tắc nghiệp vụ), `docs/decisions/0001-hash-router.md` (đã thay thế) và `0002-react-router.md`, `docs/context-map.md` (luôn nạp / truy xuất / không nạp).
- Bước 08, Context7: server cấu hình ở `.mcp.json` (scope project), gọi được. Đã lấy tài liệu `/remix-run/react-router` bản 7.18.7 (khớp `web/package.json`) về `NavLink` với `className` dạng hàm. Đã dùng thêm để kiểm `Devices.tsx`: `useNavigate` import từ `react-router` đúng chuẩn v7, không thấy API deprecated của React Router hay React 19 (chưa xác nhận `React.ChangeEvent`/`React.FormEvent`, vì đó là kiểu của `@types/react`).

## Kiểm tra
- `cd web && npm run build` → `tsc -b` + `vite build` thành công. Chạy ngày 11/12.
- `cd web && npm run lint` → không báo lỗi. Chạy ngày 11/12.
- Dev server: `/`, `/devices`, `/tickets/new` mở thẳng đều trả 200 (không 404 khi tải lại đường dẫn sâu).
- `NavLink` render thử bằng `MemoryRouter` với đúng `className` của `Layout.tsx`: `/devices/TB-001` vẫn làm sáng "Thiết bị", `/tickets/new` làm sáng "Phiếu kiểm tra", đều có `aria-current="page"`. Đối chiếu với mã nguồn `react-router@7.18.7` trong `node_modules`: `isPending`/`isTransitioning` luôn `false` ở `BrowserRouter` (không có data router); code hiện chỉ dùng `isActive` nên không ảnh hưởng.
- Chưa mở trình duyệt thật để thử luồng đăng nhập/đăng xuất/hết phiên và menu.
- Không có test tự động: repo không có script `npm test`, không có file `*.test.tsx`, `package.json` không có `vitest`.

## Quyết định
- Dùng `react-router` (BrowserRouter), thay router hash tự viết; xem `docs/decisions/0002-react-router.md`.
- Bỏ test Vitest cho web ở giai đoạn này (chủ dự án quyết định); chỉ kiểm bằng `npm run build`, `npm run lint` và chạy tay.
- Nút "Tạo & Giao phiếu" ẩn với technician vì W05 chỉ dành cho manager; quyền thật vẫn do mock API kiểm (`createTicket` trả `forbidden`).
- Chỉ báo thành công sau khi API xác nhận, không báo trước.
- `docs/context-map.md` xếp `design/screens/*.html` (HTML lớn) vào "không nạp"; đặc tả bằng chữ nằm ở `docs/screens.md`.

## Blocker / rủi ro
- Màn chưa làm, hiện `Placeholder`: W02 (`/overview`), W04 (`/devices/TB-xxx`, dòng bảng ở W03 dẫn tới đây), W07 (`/tickets/Pxxx`, nút sau khi giao phiếu dẫn tới đây).
- `git stash` (`stash@{0}`) còn giữ các file untracked cũ: `docs/fixtures/injection-sample.md`, `docs/terminal.md`, `scripts/mock-errors.mjs` và một bản `docs/handoff.md` cũ. Fixture prompt-injection (bài 06 bước 5) chưa có trong working tree; lấy lại từ stash hoặc viết lại.
- Dữ liệu mock nằm trong bộ nhớ: tải lại trang là mất thiết bị/phiếu vừa tạo.
- `?fail=network|session` chỉ có tác dụng trên URL đang mở, mất khi chuyển trang (hệ quả của BrowserRouter).
- Hết phiên (`session`) mới được xử lý ở W05; W03 chưa xử lý.
- Không có test tự động nên mọi thay đổi chỉ được kiểm bằng build, lint và chạy tay.
- `npm install` báo cảnh báo `npm audit`, chưa xem chi tiết.
- Chưa làm benchmark 3 cặp của bước 08 và chưa có số usage token.
- Khi deploy sau này, Nginx cần `try_files ... /index.html` cho BrowserRouter.

## Bước tiếp
1. Mở trình duyệt thử đăng nhập manager/technician, đăng xuất, hết phiên (`?fail=session`), menu sáng đúng.
2. Quyết định số phận `stash@{0}`: lấy lại fixture (`git checkout 'stash@{0}^3' -- docs/fixtures`) hoặc bỏ.
3. Bước 08 còn lại: thử một yếu tố nén (`rg` hoặc RTK), benchmark 3 cặp (token vào/ra/cache, độ trễ, retry, pass/fail), đổi một quyết định trong ADR rồi kiểm phiên mới lấy bản mới.
4. Chạy `npm audit` và xem chi tiết.
5. Làm danh sách phiếu thật cho W06, rồi W07 để nút "Xem chi tiết phiếu" có đích.

## Mở phiên sạch
Tự nạp qua `CLAUDE.md`: `CLAUDE.md`, `AGENTS.md`, `docs/handoff.md`. Thêm theo `docs/context-map.md`: `web/src/App.tsx`, trang liên quan trong `web/src/pages/`, `web/src/mock/api.ts` nếu đụng tới dữ liệu. Không cần nạp lại cả repo.
