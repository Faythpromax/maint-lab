# Giao diện web W01–W07 theo bản thiết kế — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bảy màn W01–W07 nhìn giống `design/screens/W0<n>.html` (theme, màu, bố cục, trạng thái), giữ nguyên hành vi đang chạy.

**Architecture:** Chỉ đổi lớp trình bày. CSS thuần trong `web/src/App.css` (token + class dùng chung), icon SVG chép từ bản thiết kế vào `components/Icons.tsx`. Không đổi `api.ts`, `useLoad.ts`, route, server.

**Tech Stack:** React 19, TypeScript, Vite, CSS thuần, vitest.

**Spec:** `design/screens/W01.html`–`W07.html` (hình thức); `docs/screens.md` (trạng thái, nút); `docs/decisions/0011-web-goi-api-va-anh-xa-loi.md`.

## Global Constraints

- Không thêm thư viện npm (kể cả Tailwind, thư viện icon).
- HTML thiết kế chỉ để nhìn. Không chép: khung tài liệu (tiêu đề khung, tab trạng thái), số liệu và tên demo, "C++ Native Core", `libimage_brightness.so`, "Camera Android Phone", "Phân quyền: Được phép xem", số phiên bản. Chỉ hiện dữ liệu API trả về.
- Không nút duyệt, trả lại, bắt đầu, tải ảnh trên web. Quyền vẫn do server quyết.
- Giữ nguyên chữ trên nút và nhãn truy cập đang có: "Đăng nhập", "Thử lại", "Làm mới", "Lưu và giao", "Không xem được phiếu này", `aria-label="Trạng thái"`, `aria-label="Người nhận"`, `role="alert"` ở mọi banner lỗi, link "Chi tiết" ở W03.
- UI tiếng Việt, comment mã màn đầu file trang.
- Nhánh mới `feature/web-giao-dien-theo-design` từ `dev` đã cập nhật (PR #22 đã merge). Không commit, không push khi chủ dự án chưa yêu cầu; hết mỗi task chạy kiểm rồi dừng.
- Kiểm sau mỗi task, trong `web/`: `npm test`, `npm run build`, `npm run lint` đều exit 0.

## Quyết định khi các bản thiết kế không khớp nhau

| Chỗ lệch | Chọn |
|---|---|
| Logo sidebar: ô icon (W02, W03), chữ "M" (W04, W05), bánh răng (W06, W07) | Ô icon của W02/W03 |
| Nút chính `#1d4ed8` (W01, W03, W05) và `#2563eb` (W04, W06) | `#1d4ed8`; mục menu đang chọn `#2563eb` |
| Màu badge trạng thái W02 khác W04/W06/W07 | W02 theo bảng màu W02; W04, W06, W07 theo bảng màu W06 |

Theme (đo từ bản thiết kế): font `Inter` (400–800), mã dùng `JetBrains Mono` (500–700); nền trang `#f8fafc`; sidebar `#0f172a` rộng 240px, chữ menu `#94a3b8`; chữ chính `#0f172a`; viền `#e2e8f0`, viền ô nhập `#cbd5e1`; thẻ bo 12px, nút và ô nhập bo 8px; mã `#2563eb` đậm 700.

| Badge W06 (bo tròn) | chữ / nền / viền | Badge W02 (bo 6px) | chữ / nền / viền |
|---|---|---|---|
| assigned | `#1d4ed8` / `#eff6ff` / `#bfdbfe` | assigned | `#475569` / `#f1f5f9` / `#cbd5e1` |
| in_progress | `#92400e` / `#fffbeb` / `#fde68a` | in_progress | `#1d4ed8` / `#eff6ff` / `#bfdbfe` |
| submitted | `#7e22ce` / `#faf5ff` / `#e9d5ff` | submitted | `#c2410c` / `#fff7ed` / `#fed7aa` |
| approved | `#047857` / `#ecfdf5` / `#a7f3d0` | approved | `#15803d` / `#f0fdf4` / `#bbf7d0` |

## Phần mới so với bản thiết kế

| Tính năng | Cách hiện |
|---|---|
| W02 thẻ "Quá hạn" | Thẻ thứ năm cùng kiểu, badge và số đỏ `#dc2626`; lưới 5 cột, hẹp thì xuống dòng |
| W03 sửa thiết bị | Nút phụ nhỏ "Sửa" cạnh "Chi tiết →"; modal dùng lại kiểu modal thêm, ô mã khóa |
| W05 thiết bị trong URL không hợp lệ | Option "-- Chọn thiết bị --" và lỗi tại ô theo kiểu khung 2 |
| W05 conflict | Banner khung 4 kèm link "Xem danh sách phiếu (W06)" |
| W07 "Lỗi API" | Thẻ lỗi giữa trang kiểu W04 khung 4 |
| Hết phiên (W02, W07 vẽ tại chỗ) | Giữ cách hiện tại: về W01, banner khung 5 của W01 |

## So sánh hiện tại với thiết kế

| Màn | Đang thiếu hoặc khác |
|---|---|
| Khung | Không icon menu, không nhãn "THỰC ĐƠN CHÍNH", không avatar; kỹ thuật viên vẫn thấy menu W02, W03 |
| W01 | Không logo, dấu `*` đỏ, mũi tên nút, icon banner |
| W02 | Thẻ không có badge màu, số không tô màu, khung chờ là 4 dòng thay vì 4 thẻ |
| W03 | Không icon tìm kiếm, mã không tô xanh, vị trí không là chip, không chân bảng, modal thô |
| W04 | QR không nằm trong khung riêng, không chip mã và vị trí, breadcrumb đơn giản, trạng thái là chữ thường |
| W05 | Không thanh breadcrumb trắng, không dòng gợi ý dưới ô thiết bị, lỗi ô thiếu nhãn "Bắt buộc" |
| W06 | Trạng thái không là badge, người nhận không avatar, không pill tổng số, thanh lọc khác |
| W07 | Một cột, ảnh nhỏ, không thanh độ sáng, lịch sử là bảng thay vì timeline |

## Review Focus

- `brightness` là `null`, 0, 59, 60: null không vẽ thanh; dưới 60 báo "Ảnh tối, nên chụp lại", không kết luận hỏng (test ở Task 8).
- Tên thiết bị 200 ký tự, vị trí rỗng, mã 50 ký tự không có dấu cách: bảng và thẻ không tràn ngang (kiểm mắt Task 4, 7).
- Tên người không có " - " hoặc một từ: avatar và dòng đội vẫn đúng (test ở Task 1).
- Cửa sổ 1280px: lưới W02, W04, W07 xuống cột, không bị cắt (kiểm mắt Task 9).
- Mất mạng tới Google Fonts: trang vẫn đọc được bằng font hệ thống (kiểm mắt Task 9).

## Cách so bằng mắt (dùng ở mọi task)

Chụp bản thiết kế (khung 1440px) và app cùng cỡ, đặt cạnh nhau. Công cụ: `playwright-core` cài trong thư mục tạm ngoài repo, `chromium.launch({ channel: 'msedge' })`. App chạy với server trên database test. Mỗi khung trạng thái trong HTML có tiêu đề "TRẠNG THÁI n" hoặc "FRAME n"; so đúng khung tương ứng. Chỗ được phép khác: dữ liệu thật, các mục ở hai bảng "Quyết định" và "Phần mới".

---

### Task 1: Theme, khung và phần dùng chung

**Files:**
- Modify: `web/index.html` (`lang="vi"`, `<link>` Google Fonts), `web/src/App.css`, `web/src/components/Layout.tsx`, `web/src/components/Feedback.tsx`, `web/src/format.ts`
- Create: `web/src/components/Icons.tsx`, `web/src/components/StatusBadge.tsx`, `web/src/format.test.ts`

**Interfaces — Produces:**
- `splitName(name: string): { person: string; team: string }` — tách ở " - " đầu tiên.
- `avatarText(name: string): string` — chữ đầu của từ cuối trong `person`, viết hoa.
- `shortName(email: string): string` — phần trước `@`.
- `STATUS_SHORT: Record<Status, string>` — "Đã giao", "Đang thực hiện", "Chờ duyệt", "Hoàn tất".
- `<StatusBadge status={Status} variant?: 'list' | 'overview' short?: boolean />`
- Class CSS: `.badge`, `.chip`, `.mono`, `.code`, `.card`, `.btn`, `.btn.sm`, `.banner(.warn|.ok)`, `.skel`, `.empty`, `.crumbbar`.

- [ ] **Step 1: Viết test**

```ts
expect(splitName('Nguyễn Văn A - Đội Cơ điện')).toEqual({ person: 'Nguyễn Văn A', team: 'Đội Cơ điện' })
expect(splitName('Quản lý')).toEqual({ person: 'Quản lý', team: '' })
expect(avatarText('Nguyễn Văn A - Đội Cơ điện')).toBe('A')
expect(avatarText('an')).toBe('A')
expect(shortName('tech-a@gmail.com')).toBe('tech-a')
```

- [ ] **Step 2:** `npm test` → FAIL vì chưa có hàm.
- [ ] **Step 3:** Viết các hàm, `StatusBadge` (nhãn đầy đủ dùng `STATUS`), token và class trong `App.css`.
- [ ] **Step 4:** `Layout`: logo, nhãn "THỰC ĐƠN CHÍNH", icon mỗi mục, avatar ("QL" cho quản lý, `avatarText` cho kỹ thuật viên), vai trò, nút đăng xuất có `aria-label="Đăng xuất"`. Kỹ thuật viên: nhãn "THỰC ĐƠN KỸ THUẬT", chỉ mục "Phiếu kiểm tra", hộp "Quyền hạn Kỹ thuật viên" (W06 khung 2). Đổi URL bằng tay vẫn ra "Không có quyền truy cập".
- [ ] **Step 5:** `Skeleton`, `LoadError` theo kiểu khung đang tải và lỗi của thiết kế. `npm test`, `build`, `lint` pass; so khung sidebar với W02.

### Task 2: W01 Đăng nhập

**Files:** Modify `web/src/pages/Login.tsx`, `App.css`

- [ ] **Step 1:** Theo W01: thẻ 440px bo 16px padding 32px, logo 48px nền `#1d4ed8`, `*` đỏ, nút rộng kèm mũi tên, banner có icon; đang tải có spinner; lỗi kết nối và hết phiên theo khung 4, 5. Lỗi 429 dùng banner lỗi.
- [ ] **Step 2:** So khung 1–5. Ba lệnh kiểm pass.

### Task 3: W02 Tổng quan

**Files:** Modify `web/src/pages/Overview.tsx`, `App.css`

- [ ] **Step 1:** Breadcrumb, tiêu đề, 5 thẻ (badge bảng màu W02, số 30px đậm 800: `#0f172a`, `#2563eb`, `#d97706`, `#059669`, đỏ cho quá hạn). Số 0 màu `#94a3b8`.
- [ ] **Step 2:** Khung chờ 5 thẻ kèm chip "Đang lấy số liệu từ máy chủ..."; rỗng và lỗi theo khung 3, 4.
- [ ] **Step 3:** Bấm thẻ vẫn mở W06 đã lọc. So khung 1–4. Ba lệnh kiểm pass.

### Task 4: W03 Thiết bị

**Files:** Modify `web/src/pages/Devices.tsx`, `App.css`

- [ ] **Step 1:** Thanh tìm kiếm có icon, "Tổng số", chip "Dữ liệu từ máy chủ API"; bảng: mã `.code .mono`, vị trí là `.chip` (rỗng hiện "—"), "Chi tiết →"; chân bảng "Hiển thị x / y thiết bị".
- [ ] **Step 2:** Modal theo khung 5, 6 (tiêu đề, lỗi tại ô, nút "Đang lưu"); khung chờ, rỗng, không kết quả, lỗi theo khung 2, 3, 4, 7. Nút "Sửa" theo bảng "Phần mới".
- [ ] **Step 3:** So khung 1–7; thử tên 200 ký tự. Ba lệnh kiểm pass.

### Task 5: W04 Chi tiết thiết bị

**Files:** Modify `web/src/pages/DeviceDetail.tsx`, `App.css`

- [ ] **Step 1:** Breadcrumb "Quay lại danh sách thiết bị (W03) / Chi tiết thiết bị & QR / <mã>"; thẻ trên: chip mã, tên 24px, chip vị trí, hai nút (chính "Tạo phiếu cho thiết bị này", phụ "Tải QR" có icon); cột phải 280px khung QR kèm ghi chú vàng "QR chỉ chứa mã thiết bị.".
- [ ] **Step 2:** Bảng lịch sử: đầu thẻ có "Tổng: n phiếu", `StatusBadge`, hạn `dd/mm/yyyy • hh:mm`. Khung chờ, chưa có phiếu, không tồn tại theo khung 2–4.
- [ ] **Step 3:** So khung 1–4. Ba lệnh kiểm pass.

### Task 6: W05 Giao phiếu

**Files:** Modify `web/src/pages/NewTicket.tsx`, `App.css`

- [ ] **Step 1:** `.crumbbar` trắng "Phiếu kiểm tra / Tạo và giao phiếu mới"; form 560px; dòng gợi ý QR dưới ô thiết bị; option thiết bị "mã - tên (vị trí)"; "(Không bắt buộc)" mờ cạnh ghi chú; nút "Hủy", "Lưu và giao" có icon.
- [ ] **Step 2:** Lỗi ô: nhãn đỏ kèm "Bắt buộc", viền đỏ, dòng lỗi có icon; đang lưu và lỗi API theo khung 3, 4.
- [ ] **Step 3:** So khung 1–5 (khung 5 ứng với banner thành công trên W07). Ba lệnh kiểm pass.

### Task 7: W06 Danh sách phiếu

**Files:** Modify `web/src/pages/TicketList.tsx`, `App.css`

**Interfaces — Consumes:** `StatusBadge`, `splitName`, `avatarText`, `shortName`.

- [ ] **Step 1:** Quản lý: tiêu đề kèm pill "Tất cả n phiếu", nút "Tạo & Giao phiếu (W05)"; thanh lọc một thẻ (hai select có nhãn, ô "Chỉ xem phiếu Quá hạn" có chấm đỏ, "Hiển thị: x/y phiếu", "Làm mới").
- [ ] **Step 2:** Dòng bảng: mã xanh + "Tạo: ..."; "mã • tên" + vị trí; avatar + `shortName` + tên người (đội); badge; hạn hai dòng (dòng phụ xanh khi còn hạn, cam khi hôm nay, đỏ khi quá hạn); "Xem chi tiết (W07)". Chân bảng như thiết kế.
- [ ] **Step 3:** Kỹ thuật viên: breadcrumb "Kỹ thuật / Phiếu kiểm tra của tôi", tiêu đề "Phiếu kiểm tra được giao", pill "n phiếu của <shortName>", ghi chú vàng về bộ lọc người nhận bị ẩn.
- [ ] **Step 4:** Khung chờ, không khớp bộ lọc, chưa có phiếu, lỗi theo khung 3–5. So khung 1–5. Ba lệnh kiểm pass.

### Task 8: W07 Chi tiết phiếu

**Files:** Modify `web/src/pages/TicketDetail.tsx`, `web/src/format.ts`, `web/src/format.test.ts`, `App.css`

**Interfaces — Produces:**
- `brightnessLevel(b: number | null): 'none' | 'dark' | 'ok'` — `dark` khi `b < 60` (ADR 0005).
- `eventTitle(from: Status | null, to: Status): string`

- [ ] **Step 1: Viết test**

```ts
expect([null, 0, 59, 60].map(brightnessLevel)).toEqual(['none', 'dark', 'dark', 'ok'])
expect(eventTitle(null, 'assigned')).toBe('Tạo và giao phiếu')
expect(eventTitle('assigned', 'in_progress')).toBe('Bắt đầu thực hiện')
expect(eventTitle('submitted', 'in_progress')).toBe('Trả lại phiếu')
expect(eventTitle('in_progress', 'submitted')).toBe('Nộp phiếu kiểm tra')
expect(eventTitle('submitted', 'approved')).toBe('Duyệt phiếu')
```

- [ ] **Step 2:** `npm test` → FAIL. Viết hai hàm → PASS.
- [ ] **Step 3:** Đầu trang: nút "Quay lại", breadcrumb, chip vàng "Màn hình web chỉ để theo dõi. Việc duyệt thực hiện trên ứng dụng desktop (D03)". Thẻ tóm tắt: "Mã phiếu: Pxxx", badge, "Tạo lúc", "Revision: n"; bốn ô (thiết bị; kỹ thuật viên; hạn kèm "Đã nộp lúc ..."; ghi chú giao việc, "Tạo bởi" = `events[0].actor.name`). Ghi chú nộp hiện trong mục timeline của lần nộp.
- [ ] **Step 4:** Lưới 3fr/2fr: trái là ảnh lớn (người nộp, thời điểm đè góc dưới) và hộp độ sáng (thanh 0–255, `analysis_version`); phải là timeline (chấm và badge mã trạng thái theo W07, lý do trong hộp) và hộp "Quy chuẩn phê duyệt". Nhiều ảnh thì xếp dọc, mới nhất trên.
- [ ] **Step 5:** Khung chờ, "Chưa có ảnh", không xem được, lỗi ảnh theo khung 2–5. So khung 1–5. Ba lệnh kiểm pass.

### Task 9: Kiểm toàn bộ

- [ ] **Step 1:** So cả 7 màn cạnh bản thiết kế ở 1440px và 1280px; chặn `fonts.googleapis.com` xem một lần.
- [ ] **Step 2:** Chạy hết luồng: đăng nhập hai vai trò, tạo, sửa thiết bị, giao phiếu, lọc, xem chi tiết, tắt server rồi Thử lại.
- [ ] **Step 3:** Cập nhật `docs/handoff.md`. Ghi rõ màn hoặc trạng thái chưa so được.
