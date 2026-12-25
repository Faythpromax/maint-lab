---
title: 'MLB-15 lượt 2: nộp, duyệt, trả lại phiếu'
type: feature
ticket: ''
created: '2026-12-24'
status: built
baseline_revision: 'ac01240c8fc2b2d755d94946c05f254eeaf33f86'
route: 'full'
route_source: 'auto'
risk: 'high'
review: 'thorough'
review_source: 'pinned'
lenses_ran: ['blind-hunter', 'edge-case-hunter', 'verification-gap', 'intent-alignment']
review_loop_iteration: 0
context:
  - 'docs/decisions/0008-idempotency-va-luu-anh.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Phiếu mới đi được tới `in_progress`; chưa có API nộp, duyệt, trả lại. Giới hạn 20 ảnh tính cả đời phiếu nên phiếu đủ ảnh bị trả lại sẽ không nộp lại được.

**Approach:** Thêm `POST /api/inspections/:id/{submit,approve,reject}` dùng lại `runAction`. Ghi chú nộp lưu ở `reason` của event `submitted`. Giới hạn 20 ảnh tính từ lần trả lại gần nhất. Xong khi test chạy trọn luồng giao → bắt đầu → ảnh → nộp → trả lại → ảnh → nộp → duyệt với đúng người làm và thời điểm.

## Boundaries & Constraints

**Always:**
- Quyền kiểm ở server, vai trò đọc từ DB. Thứ tự: quyền → dữ liệu → receipt → `expectedRevision` → trạng thái → điều kiện ảnh.
- Mỗi lần đổi trạng thái: `revision + 1` và đúng một event; cùng `requestId` trả kết quả cũ.
- Không sửa, xóa event hay ảnh; không tạo phiếu mới khi trả lại.
- "Ảnh tính được" = ảnh tải sau event trả lại gần nhất (`submitted → in_progress`), hoặc mọi ảnh nếu chưa bị trả lại.

**Never:** `LIMIT` danh sách, README, `docs/api.md`, `PATCH /api/assets`, `web/`, migration mới, thư viện mới.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-23, 27 | Nộp | Người được giao, `in_progress`, có ảnh tính được, `{expectedRevision, requestId, note?}` | 200, chi tiết phiếu `submitted`; event `reason` = note đã trim, `null` nếu trống | — |
| REQ-21 | Nộp thiếu ảnh | Chưa có ảnh, hoặc chỉ có ảnh trước lần trả lại | Không đổi | 422 `photo_required` |
| REQ-29, 82 | Nộp sai người | Manager / kỹ thuật viên khác / id lạ | Không đổi | 403 / 404 / 404 |
| REQ-30, 31 | Duyệt | Manager, `submitted`, `{expectedRevision, requestId}` | 200, `approved`, 1 event | — |
| REQ-33, 35 | Trả lại | Manager, `submitted`, thêm `reason` | 200, `in_progress`, event giữ lý do | — |
| REQ-34 | Lý do trống | Thiếu, rỗng, toàn khoảng trắng | Không đổi | 422 `invalid_input` |
| REQ-39, 45 | Kỹ thuật viên duyệt/trả lại | Kể cả người được giao, body có `role` | Không đổi | 403 |
| REQ-44 | Không token | Cả ba lệnh | Không đổi | 401 |
| REQ-40, 41, INV-7 | Sai trạng thái | Nộp khi không `in_progress`; duyệt/trả lại khi không `submitted` | Không đổi | 409 `invalid_state` |
| REQ-73 | Revision lệch | `requestId` mới | Không đổi, không receipt | 409 `revision_mismatch` |
| REQ-25, 32 | Gửi lặp | Cùng `requestId`, tuần tự hoặc đồng thời | Cùng body, 1 event | Khác nội dung: 409 `request_id_reused` |
| REQ-31 | Duyệt và trả lại đồng thời | Cùng revision | Một 200, một 409, 1 event | 409 `revision_mismatch` |
| REQ-20 | Giới hạn ảnh | 20 ảnh, nộp, bị trả lại | Tải thêm được 20 ảnh; ảnh cũ còn | Ảnh tính được thứ 21: 422 `too_many_photos` |
| REQ-21 | Trả lại lần hai | Nộp → trả lại → ảnh → nộp → trả lại → nộp | Chỉ lần trả lại mới nhất tính; tải ảnh mới rồi nộp được | 422 `photo_required` |
| REQ-64 | Body sai, cả ba lệnh | Thiếu/sai `expectedRevision`, `requestId`; `note`, `reason` quá 2000 ký tự hoặc có NUL | Không đổi | 422 `invalid_input` |
| REQ-13, 29 | Manager duyệt/trả lại id không có | UUID lạ, `P001`, `%00` | — | 404 `not_found` |
| REQ-29, 39 | Quyền trước body | JSON hỏng từ người sai quyền | Không đổi | 403 / 404 |
| REQ-21, INV-7 | Tải ảnh và nộp đồng thời | Cùng phiếu | Đúng một lệnh thành công | 409 `revision_mismatch` (nộp) hoặc `invalid_state` (tải) |

</frozen-after-approval>

## Code Map

- `server/src/services/actions.ts` -- `ownInspection` lọc `assigned_to`; `runAction` khóa dòng, receipt. Thêm nhánh manager.
- `server/src/routes/inspections.ts` -- route `start` là mẫu; `writeGuards` (assignee); `detail(id, userId, isManager, client)`; upload đếm mọi ảnh để áp `MAX_PHOTOS`.
- `server/src/middleware/auth.ts`, `body.ts` -- `requireManager`, `jsonBody`, `parseBody`, `text(max)`; dùng lại, không sửa.
- `server/tests/inspection.ts` (`make`, `row`, `events`, `failInsert`), `db.ts` (`bearers`, `resetDb`), `start.test.ts` (mẫu test), `photos.test.ts` (helper upload).

## Tasks & Acceptance

**Execution:**
- [x] `server/tests/review.test.ts` -- test mọi dòng ma trận; chạy thấy fail trước khi viết route.
- [x] `server/src/services/actions.ts` -- `ownInspection` nhận `userId: string | null` (null = manager, không lọc); `Action.asManager`; thêm helper kiểm revision/trạng thái và helper đổi trạng thái + ghi event (`clock_timestamp()`).
- [x] `server/src/routes/inspections.ts` -- thêm `submit` (writeGuards), `approve`, `reject` (`requireManager`); `start` dùng helper; đếm ảnh cho submit và upload tính từ lần trả lại gần nhất.
- [x] `docs/decisions/0009-ghi-chu-nop-va-gioi-han-anh.md` -- ghi hai quyết định; `0008` chỉ đổi dòng trạng thái (mục 6 được 0009 thay).
- [x] `docs/handoff.md` -- cập nhật trạng thái, phần còn lại của B.

**Acceptance Criteria:**
- REQ-36: WHEN phiếu đã qua trả lại rồi duyệt, the server shall trả đủ event và ảnh của các lượt trước qua `GET /api/inspections/:id`.
- REQ-46: IF ghi event thất bại, THEN the server shall giữ nguyên `status` và `revision` cho cả ba lệnh.
- REQ-35: WHEN luồng đầy đủ chạy xong, mỗi event shall có đúng actor, `from`, `to` và `createdAt` không giảm.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### Lượt 1 (thorough)

high 0, medium 1, low 15, false 3, maybe-false 0.

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| BH1 OQ-4 mới đóng một nửa | false | — | ADR 0007 mục 1 đã ghi chỗ lưu ghi chú giao; 0007 + 0009 đủ hai nửa. |
| BH2 product-spec còn ghi OQ-4 chưa chốt | low | patch | Dòng 215, 317; sửa trực tiếp. |
| BH3 AGENTS.md lạc hậu | low | defer | File chỉ dẫn agent. |
| BH4 submittedAt còn sau khi trả lại | low | reject | Là thời điểm nộp gần nhất; client xét `status`; sửa phải thêm nhánh. |
| BH5 không có trường riêng cho ghi chú/lý do | low | reject | Intent chốt lưu ở reason của event; ADR 0009 ghi cách đọc; sửa thêm bề mặt API. |
| BH6 đồng hồ lùi làm sai mốc ảnh | low | reject | Cần bước lùi lớn hơn khoảng trả lại→tải ảnh; sửa phải có migration, intent cấm. |
| BH7 chưa test gửi lại sau khi trạng thái đã đổi | low | reject | Test gửi lặp đã gửi lại sau khi trạng thái đổi; receipt đọc trước revision/trạng thái. |
| BH8 test đua tải/nộp có thể chỉ chạy một nhánh | low | reject | Nhánh revision cũ và upload tăng revision đã có test tất định. |
| BH9 dòng trạng thái ADR 0008 mơ hồ | low | patch | Chuyển ngoại lệ ra sau ngoặc. |
| BH10 tên startBody | low | patch | Đổi thành commandBody. |
| EC1 đồng hồ lùi (trùng BH6) | low | reject | Như BH6. |
| VG1 chưa test mốc trả lại theo từng phiếu | medium | patch | Thêm test hai phiếu. |
| IA1 chưa chạy trên server build/DB thật | false | — | Intent đặt đích là test; handoff đã ghi chưa chạy thật. |
| IA2 test 20 ảnh không nộp lại | low | patch | Thêm submit 200. |
| IA3 ảnh test ghi thẳng DB | false | — | Giới hạn đếm trên dòng `photos`, dùng cùng clock_timestamp() như route. |
| IA4 chưa kiểm submittedAt/approvedAt | low | patch | Thêm assert. |
| IA5 test đồng thời phụ thuộc lịch chạy | low | reject | Như BH8; hai thứ tự duyệt/trả lại đối xứng. |
| IA6 ghi chú/lý do chỉ nằm trong events | low | reject | Như BH5. |
| IA7 hồ sơ OQ-4 lệch nhau | low | patch | Như BH2. |

## Design Notes

- `note` và `reason` tối đa 2000 ký tự, như ghi chú giao (ADR 0007).
- `reason` của event `submitted` là ghi chú nộp; client lấy lý do trả lại từ event `submitted → in_progress`, không lấy "event cuối có reason".
- Payload idempotency: submit `[expectedRevision, note]`, approve `[expectedRevision]`, reject `[expectedRevision, reason]`.
- `note` là `text(2000).default("")`: thiếu và `""` cho cùng hash; lưu `note || null`.
- Mốc trả lại so ngay trong SQL, dùng chung cho tải ảnh và nộp: `created_at > coalesce((SELECT max(created_at) … from_status='submitted' AND to_status='in_progress'), '-infinity')`. Không đưa qua JS (mất microsecond).
- ADR 0009 ghi: ghi chú nộp là `reason` của event `to='submitted'` mới nhất (sau khi bị trả lại, đó là ghi chú lượt trước); lý do trả lại chỉ hiện khi phiếu `in_progress` (REQ-28).
- ADR 0009 ghi hệ quả: tổng ảnh mỗi phiếu không còn trần; receipt lưu cả chi tiết phiếu nên lớn dần theo số lượt.
- Bốn lệnh cùng khuôn đổi trạng thái nên gom vào helper, không viết lặp.

## Verification

**Commands** (trong `server/`):
- `npm test` -- expected: mọi test pass, gồm 79 test cũ.
- `npm run build` -- expected: exit 0.
