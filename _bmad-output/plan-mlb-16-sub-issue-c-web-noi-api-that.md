---
title: 'Sub-issue C (#19), phần web: W01–W07 gọi API thật'
type: feature
ticket: ''
created: '2026-12-25'
status: built
baseline_revision: '37a634cc6fec984681c9ae0cd4e42f9ab45bab1d'
route: 'full'
route_source: 'auto'
risk: 'medium'
review: 'thorough'
review_source: 'pinned'
lenses_ran: ['blind-hunter', 'edge-case-hunter', 'verification-gap', 'intent-alignment']
review_loop_iteration: 0
context:
  - 'docs/decisions/0011-web-goi-api-va-anh-xa-loi.md'
  - 'docs/api.md'
  - 'docs/screens.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `web/` chạy trên dữ liệu giả, mất khi tải lại; W02, W04, W07 chưa có giao diện. Web chưa dùng chung phiếu với server.

**Approach:** Thay `mock/` bằng lớp gọi API theo ADR 0011, làm đủ W01–W07 theo `docs/screens.md`. Xong khi tắt rồi mở server và tải lại web, dữ liệu và ảnh vẫn còn.

## Boundaries & Constraints

**Always:**
- Quyền do server quyết; ẩn nút chỉ là phụ.
- Chỉ báo thành công sau khi API xác nhận; lỗi mạng giữ dữ liệu form và có nút Thử lại.
- Đúng các trạng thái của từng màn trong `docs/screens.md`, không thêm trạng thái (W07 đã thêm dòng "Lỗi API", chủ dự án chốt 25/12).
- Comment mã màn đầu file trang (`// W04: ...`), UI tiếng Việt, dùng class có sẵn trong `App.css`.
- QR chỉ chứa mã thiết bị.
- Thư viện mới chỉ có `qrcode`, `@types/qrcode`, `vitest`.

**Never:** sửa `server/` ngoài giới hạn đăng nhập (chủ dự án chốt thêm 25/12); nút duyệt, trả lại, bắt đầu, tải ảnh trên web (kể cả khi bản Stitch có); W08, W09; thư viện UI hay quản lý state.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected | Error Handling |
|----|----------|--------------|----------|----------------|
| REQ-47, 48 | Đăng nhập | Đúng / sai mật khẩu | Manager tới W02, kỹ thuật viên tới W06 | `credentials`: giữ email. Ô trống: `required`, không gửi |
| REQ-43 | Hết phiên | 401 `unauthorized` ở bất kỳ màn nào, kể cả khi tải ảnh | Về W01 kèm thông báo | Không báo lỗi ảnh |
| ADR-11 | Ánh xạ lỗi | Mọi dòng bảng ADR 0011 | Đúng `kind`, giữ `code`, `message` | `fetch` ném lỗi: `network` |
| REQ-49, 50 | W02 | Có phiếu / không có phiếu | 4 số trạng thái và số quá hạn; bấm số mở W06 đã lọc / hướng dẫn kèm nút tới W03 | Lỗi: Thử lại |
| REQ-01, 02, 06 | W03 tạo, sửa | Thiếu tên / mã trùng / hợp lệ | Lỗi tại ô, giữ dữ liệu / danh sách cập nhật | `duplicate`; `invalid` hiện `message`; `network` kèm Thử lại; `session` về W01 |
| REQ-03, 71 | W04 | Mã có / không có | Thông tin, QR tải được dạng PNG, lịch sử phiếu / báo rõ, có đường về W03 | Chưa có phiếu: nút tạo |
| REQ-07, 09, 81 | W05 | Hợp lệ / thiếu ô / thiết bị đã có phiếu chưa duyệt | Sang W07 kèm mã và trạng thái / lỗi tại ô / hiện `message` kèm liên kết sang W06, giữ form | `conflict`; tải thiết bị, kỹ thuật viên lỗi thì Thử lại tải lại, không gửi form |
| REQ-11, 70 | W06 | Manager / kỹ thuật viên | Bộ lọc trạng thái, người nhận (chỉ manager), quá hạn | Kỹ thuật viên không gọi `/api/technicians` |
| REQ-13, 37, 38 | W07 | Có ảnh / chưa ảnh / phiếu người khác | Ảnh mới trước kèm người nộp, thời điểm, brightness, analysis_version; ghi chú nộp; lịch sử kèm lý do / "Chưa có ảnh" / chỉ "Không xem được phiếu này" | Lỗi ảnh: nút thử lại riêng phần ảnh. Lỗi tải phiếu: báo lỗi kèm Thử lại |
| REQ-71 | W07 Quay lại | Mở từ W06 / W04 / sau khi tạo ở W05 | Về W06 (giữ bộ lọc) / W04 / W06 | Mở thẳng URL: về W06 |
| MLB-16 | Giới hạn đăng nhập sai | Sai 5 lần trong 15 phút cho một email | Lần sau nhận 429 kể cả đúng mật khẩu; hết 15 phút hoặc đăng nhập đúng thì đếm lại | `too_many_attempts`; W01 hiện `message` |

</frozen-after-approval>

## Code Map

- `web/src/App.tsx` -- route, `sessionStorage`, `expire()`, `manager()`; còn thiếu `/overview`, `/devices/:id`, `/tickets/:id`.
- `web/src/mock/api.ts`, `data.ts` -- `ApiError`, kiểu dữ liệu, `technicians()` đồng bộ; bỏ cả thư mục.
- `web/src/pages/Login.tsx`, `Devices.tsx`, `NewTicket.tsx`, `TicketList.tsx` -- giữ giao diện và trạng thái, đổi nguồn dữ liệu.
- `web/src/components/Layout.tsx` -- chỉ đổi import kiểu.
- `web/src/pages/Devices.tsx` hiện bắt mọi lỗi lưu thành "kiểm tra kết nối" và chưa nhận `onExpire`; `NewTicket.tsx` nút Thử lại gọi `submit()` cả khi lỗi tải danh sách; `Login.tsx` còn gợi ý mật khẩu mock (bỏ, server dùng `SEED_PASSWORD`).
- `design/screens/W02.html`, `W04.html`, `W07.html` -- đầu vào thiết kế.
- `docs/api.md` -- hợp đồng: phiếu có `id` (UUID) và `code`, `asset`, `assignee`; đăng nhập chỉ trả `accessToken`, lấy người dùng bằng `/api/me`.

## Tasks & Acceptance

**Execution:**
- [x] `web/package.json` -- thêm `qrcode`, `@types/qrcode`, `vitest`, script `test`.
- [x] `web/src/api.test.ts` -- test ánh xạ lỗi, header token, 204 và phản hồi hỏng; thấy fail trước.
- [x] `web/src/api.ts`, `web/vite.config.ts`, xóa `web/src/mock/` -- lớp gọi API, kiểu dữ liệu, proxy `/api`.
- [x] `web/src/pages/Login.tsx`, `TicketList.tsx`, `App.tsx`, `components/Layout.tsx` -- lát đầu tiên: đăng nhập rồi thấy phiếu thật.
- [x] `web/src/pages/Devices.tsx`, `NewTicket.tsx` -- W03 thêm sửa tên, vị trí; W05 chọn theo UUID.
- [x] `web/src/pages/Overview.tsx`, `DeviceDetail.tsx`, `TicketDetail.tsx` -- W02, W04, W07.
- [x] `docs/product-spec.md`, `_bmad-output/epic-maintenancelab/prd-epic-maintenancelab/prd-epic-maintenancelab.md` -- OQ-3 đã chốt (ADR 0011).
- [x] `CLAUDE.md`, `docs/context-map.md` -- bỏ tham chiếu `web/src/mock/`, trỏ sang `web/src/api.ts` và ADR 0011.
- [x] `README.md`, `AGENTS.md`, `docs/handoff.md` -- web cần server đang chạy, cấu trúc mới, lệnh `npm test`.
- [x] `server/src/routes/auth.ts`, `server/tests/auth.test.ts`, `README.md`, `docs/api.md` -- giới hạn đăng nhập sai.

**Acceptance Criteria:**
- REQ-12: WHEN server đổi trạng thái một phiếu và người dùng bấm Làm mới ở W06, the web shall hiện trạng thái mới.
- REQ-42: WHEN server và web khởi động lại, the web shall hiện lại cùng phiếu, ảnh và lịch sử.
- INV-7: IF server không chạy, THEN mỗi màn shall báo lỗi kết nối kèm nút Thử lại và không báo thành công.

## Implementation Notes

## Plan Change Log

- 25/12: chủ dự án đưa giới hạn đăng nhập sai (5 lần / 15 phút / email) vào plan này, làm thẳng, không qua review nhiều lens. `npm test` ở `server/` 113/113, build pass.

## Review Triage Log

| # | Phát hiện (lens) | Mức | Xử lý | Bằng chứng |
|---|---|---|---|---|
| 1 | W05 `?device=` lạ hoặc đã ngưng thì tự chọn thiết bị khác (blind, edge, gap, intent) | medium | patch | `NewTicket.tsx` lấy `assets[0]` |
| 2 | W04 còn nút tạo phiếu cho thiết bị đã ngưng (edge, gap) | low | bỏ | App không đổi được `active`; sau #1 form để trống |
| 3 | W05 mất phản hồi, Thử lại nhận `conflict` (blind) | low | bỏ | Chủ dự án đã duyệt: hiện `message` kèm liên kết W06 |
| 4 | Liên kết W06 rời form, mất dữ liệu (blind) | low | bỏ | Người dùng tự bấm; liên kết đã được duyệt |
| 5 | W03 mất phản hồi, Thử lại báo mã trùng, danh sách không tải lại (blind, edge) | low | bỏ | Cần timeout đúng sau khi server đã ghi; sửa phải thêm trạng thái |
| 6 | W02, W04, W06 không xử lý trần 500 dòng (blind, edge, intent) | low | bỏ | ADR 0010 chấp nhận; MVP chưa tới |
| 7 | W03 "Chi tiết" không mở được bằng bàn phím (blind) | low | patch | Chỉ có `onClick` trên dòng |
| 8 | Banner "Đã giao phiếu" còn sau khi tải lại (blind, intent) | low | bỏ | Trạng thái hiện vẫn đúng; sửa phải thêm xử lý history |
| 9 | `PhotoCard` tạo lại object URL khi render lại (blind) | low | bỏ | URL cũ được thu hồi, không rò; hiếm render lại |
| 10 | Phản hồi lưu về muộn sau khi đã rời màn (blind, edge) | low | bỏ | Cần rời màn khi đang lưu; sửa phải thêm guard |
| 11 | OQ-2 còn mô tả `mock/data.ts` (blind) | low | patch | Grep `product-spec.md` |
| 12 | `handoff.md` còn mô tả sub-issue C như chưa làm (blind) | low | sửa khi cập nhật handoff cuối task | CLAUDE.md đòi cập nhật handoff |
| 13 | Banner W01 không có `role="alert"` (blind) | low | patch | `Login.tsx` |
| 14 | Chưa test `photoBlob` thành công, `errorText`, `createAsset`, `updateAsset` (gap, blind) | medium | patch | `api.test.ts` không gọi |
| 15 | Chưa test trạng thái màn: hết phiên trong `useLoad`, W07 bị từ chối, W06 kỹ thuật viên, W05 conflict (gap, blind, intent) | medium | defer | Cần thư viện test giao diện, plan không cho thêm |
| 16 | Chưa test nội dung QR (gap) | low | bỏ | Một dòng `toDataURL(asset.code)`; test phải tách helper |
| 17 | W05 không giải thích khi không có kỹ thuật viên (blind) | low | bỏ | `screens.md` không có trạng thái đó |
| 18 | W07 ghi chú nộp vẫn là lượt trước khi bị trả lại (intent) | low | bỏ | Đúng `docs/api.md` |
| 19 | W05 có "Thử lại" cả khi `forbidden`; style inline (intent) | low | bỏ | Không ảnh hưởng người dùng |

## Design Notes

- Một file `api.ts`, một hàm `request` lo token, JSON và ánh xạ lỗi; trang giữ mẫu `onExpire` đang có.
- Ảnh cần header `Authorization` nên không dùng thẳng `<img src>`: `fetch` thành blob, tạo object URL, thu hồi khi rời màn.
- W04 (`/devices/:id`) lấy thiết bị từ `GET /api/assets` theo `id`, lịch sử lọc từ `GET /api/inspections` theo `asset.id`; server không có route riêng.
- Danh sách tối đa 500 dòng (ADR 0010): số ở W02 là tối thiểu khi chạm trần; MVP chưa tới mức đó.
- Ghi chú nộp và lý do trả lại đọc từ `events` theo `docs/api.md`.
- W05 gửi `dueAt` là `new Date(value).toISOString()`.

## Verification

**Commands** (trong `web/`):
- `npm test`, `npm run build`, `npm run lint` -- expected: pass.

Không thêm thư viện test giao diện: dòng ma trận nào là logic thuần thì có test `vitest`, trạng thái màn hình kiểm tay và ghi rõ dòng nào chưa kiểm được.

**Manual checks** (server và web đang chạy, database test):
- Đăng nhập ba tài khoản; chạy từng dòng ma trận của W01–W07.
- Bắt đầu, tải ảnh rồi nộp bằng `curl` (chưa có app mobile), mở W07 thấy ảnh. P004 của seed không có ảnh.
- Tắt server: màn báo lỗi; mở lại, Thử lại, dữ liệu và ảnh còn.
- Kỹ thuật viên B mở URL phiếu của A: chỉ thấy "Không xem được phiếu này".
