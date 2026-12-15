# W06 Danh sách phiếu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** W06 hiện danh sách phiếu thật, có lọc trạng thái/người nhận/quá hạn, phân quyền do mock API kiểm.

**Architecture:** `mock/api.ts` thêm `listTickets(actor)` chỉ lọc theo quyền; `TicketList.tsx` lọc ở client, bộ lọc lưu trên URL (`useSearchParams`). Dữ liệu mẫu 6 phiếu seed trong `mock/data.ts`, hạn tính theo "bây giờ".

**Tech Stack:** React 19, TypeScript, Vite, `react-router` 7. Không thêm thư viện.

**Spec:** `docs/superpowers/specs/2026-12-12-w06-ticket-list-design.md` (kèm `docs/screens.md` mục W06, `design/screens/W06.html`).

## Global Constraints

- UI tiếng Việt; comment đầu file trang giữ `// W06: ...`.
- Không thêm thư viện; không thêm trạng thái ngoài đặc tả W06 (loading, rỗng khi lọc, lỗi API + Thử lại, hết phiên về W01).
- Giữ nguyên `ApiErrorKind`; quyền kiểm ở `mock/api.ts`, ẩn nút chỉ là phụ.
- `Ticket` không thêm trường; ngày tạo/nộp/duyệt lấy từ `events`.
- Không có test tự động (đã bỏ Vitest): kiểm bằng `npm run build`, `npm run lint` (chạy trong `web/`) và chạy tay.
- Chỉ commit khi được yêu cầu.

## Review Focus

- `?status=xyz` hoặc `?assignee=không-tồn-tại` trên URL: coi như "tất cả", không vỡ trang.
- Kỹ thuật viên gõ `?assignee=tech-b` trên URL: bị bỏ qua, vẫn chỉ thấy phiếu của mình.
- Lọc tổ hợp (trạng thái + người nhận + quá hạn) cho kết quả rỗng: hiện thông báo rỗng kèm nút bỏ lọc, không hiện bảng trống.
- Phiếu `submitted`/`approved` không bao giờ tính là quá hạn dù `dueAt` đã qua.
- Bấm "Làm mới" liên tục: không gửi chồng yêu cầu (nút khóa khi đang tải).

---

### Task 1: Dữ liệu mẫu và `listTickets`

**Files:**
- Modify: `web/src/mock/data.ts`
- Modify: `web/src/mock/api.ts`

**Interfaces:**
- Consumes: `tickets`, `events`, `Ticket`, `Role` có sẵn.
- Produces (cho Task 2):
  - `export type TicketListItem = Ticket & { createdAt: string; submittedAt?: string; approvedAt?: string }` (trong `api.ts`).
  - `export async function listTickets(actor: { id: string; role: Role }): Promise<TicketListItem[]>`.

- [ ] **Step 1: Seed 6 phiếu trong `data.ts`.** Thay `tickets = []` và `events = []` bằng dữ liệu mẫu; xóa comment "Bắt đầu rỗng… SC01". Giờ tính từ `Date.now()` tại thời điểm tải module (ISO string). Giá trị:

  | id | thiết bị | người nhận | status | `dueAt` |
  |---|---|---|---|---|
  | P001 | TB-001 | tech-a | assigned | +2 ngày |
  | P002 | TB-002 | tech-a | in_progress | +3 giờ |
  | P003 | TB-003 | tech-b | assigned | −2 giờ (quá hạn; lệch thiết kế mẫu có chủ đích để lọc quá hạn có dữ liệu) |
  | P004 | TB-004 | tech-a | submitted | −1 giờ, đã nộp lúc −2 giờ |
  | P005 | TB-005 | tech-b | approved | −2 ngày, nộp −2 ngày −1 giờ, duyệt −2 ngày +30 phút |
  | P006 | TB-006 | tech-a | in_progress | +9 giờ |

  `note` tùy ý, ngắn. Events: mỗi phiếu có `action: 'tạo phiếu'` do `manager`; thêm `'bắt đầu'` (actor = người nhận) cho P002, P004, P005, P006; `'nộp'` cho P004, P005; `'duyệt'` (actor `manager`) cho P005. Giờ events hợp lý theo thứ tự thời gian.

- [ ] **Step 2: Thêm `TicketListItem` và `listTickets` trong `api.ts`.** Gọi `call()`; manager nhận tất cả, kỹ thuật viên chỉ phiếu có `assigneeId === actor.id`; mỗi phiếu gắn `createdAt`/`submittedAt`/`approvedAt` từ `events` cùng `ticketId` với action `'tạo phiếu'`/`'nộp'`/`'duyệt'`. Trả bản sao, không lộ mảng gốc. `createTicket` giữ nguyên (id mới tự thành P007).

- [ ] **Step 3: Kiểm.** Chạy trong `web/`: `npm run build` → thành công (không lỗi `tsc`).

### Task 2: Trang W06 và nối vào `App`

**Files:**
- Modify: `web/src/pages/TicketList.tsx`
- Modify: `web/src/App.tsx` (dòng route `/tickets`)
- Modify: `web/src/App.css` (chỉ thêm class còn thiếu; đọc file trước, dùng lại class có sẵn của `Devices.tsx`)
- Modify: `docs/handoff.md`

**Interfaces:**
- Consumes: `listTickets`, `TicketListItem`, `listDevices`, `technicians`, `ApiError` từ `../mock/api`.
- Produces: `export default function TicketList({ user, onExpire }: { user: User; onExpire: () => void })`. Route `/tickets` truyền `user` và `onExpire={expire}`.

- [ ] **Step 1: Tải dữ liệu.** `Promise.all([listTickets(user), listDevices()])`. Trạng thái: loading (skeleton như `Devices.tsx`), lỗi, đã có dữ liệu. Lỗi `session` → `onExpire()`; lỗi khác → banner kèm nút Thử lại. Nút "Làm mới" gọi lại và khóa khi đang tải.

- [ ] **Step 2: Bộ lọc trên URL.** Tham số `status` (một trong `assigned|in_progress|submitted|approved`), `assignee` (id kỹ thuật viên), `overdue=1`. Giá trị lạ → coi như không lọc. Ô lọc người nhận chỉ hiện với manager; với kỹ thuật viên bỏ qua `assignee` trên URL. Quá hạn = status không phải `submitted`/`approved` và `dueAt` < `Date.now()`. Số đếm trong ô chọn ("Đã giao (assigned) - 2", "tech-a (Nguyễn Văn A) - 4 phiếu") tính trên toàn bộ phiếu actor được thấy, không phụ thuộc bộ lọc đang chọn.

- [ ] **Step 3: Bảng.** Cột: mã phiếu + dòng phụ (theo `createdAt`/`submittedAt`/`approvedAt`), thiết bị (mã • tên + vị trí; thiếu thiết bị thì chỉ hiện mã), người nhận, trạng thái (nhãn tiếng Việt kèm mã), hạn + mô tả hạn (còn N ngày / Hôm nay còn N giờ / Quá hạn N giờ-ngày / Đã nộp / Đã duyệt), nút "Xem chi tiết" là `Link` tới `/tickets/{id}`. Hiện "N/M phiếu" (N sau lọc, M tổng). Danh sách rỗng sau lọc: thông báo "Không có phiếu khớp bộ lọc" và nút bỏ lọc (xóa các tham số, không đụng `fail`). Giữ nút "Tạo & Giao phiếu" chỉ với manager và tiêu đề/breadcrumb hiện có.

- [ ] **Step 4: Nối `App.tsx`.** Route `/tickets` render `<TicketList user={user} onExpire={expire} />`.

- [ ] **Step 5: Kiểm tự động.** Trong `web/`: `npm run build` → thành công; `npm run lint` → không lỗi.

- [ ] **Step 6: Kiểm tay** (`npm run dev -- --host 127.0.0.1 --port 5173`), ghi kết quả thật:
  - `manager@gmail.com` / `123456`: thấy 6/6 phiếu; lọc từng trạng thái; lọc người nhận; "Quá hạn" chỉ ra P003; tổ hợp rỗng hiện thông báo + bỏ lọc; F5 giữ bộ lọc; bấm "Xem chi tiết" rồi Back còn giữ bộ lọc.
  - `tech-a@gmail.com`: 4 phiếu, không có ô lọc người nhận; gõ `?assignee=tech-b` vẫn 4 phiếu; không có nút tạo phiếu.
  - `tech-b@gmail.com`: 2 phiếu (P003, P005).
  - `/tickets?fail=network`: banner + Thử lại; `/tickets?fail=session`: về W01 kèm thông báo hết phiên.
  - `/tickets?status=xyz`: hiện như không lọc.
  - Tạo một phiếu ở W05 → mã P007, vào W06 thấy phiếu mới (không tải lại trang).

- [ ] **Step 7: Cập nhật `docs/handoff.md`** theo `docs/templates/handoff-template.md`: W06 đã có danh sách; kết quả build/lint/chạy tay thật; việc chưa làm (W07, W02, W04, hết phiên ở W03); bước tiếp.
