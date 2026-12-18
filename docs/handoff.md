# Handoff — BMAD và đặc tả chung (bài 10)

<!-- Chỉ ghi trạng thái để phiên sau làm tiếp. Lịch sử → git log; lý do → docs/decisions/. Xong task thì viết lại cho task kế, đừng cộng dồn. -->

## Mục tiêu
Cài BMAD cho worktree này và làm rõ sản phẩm bằng một spec ngắn cùng các ADR cần thiết (bài 10 trong checklist PDF). Spec đã xong; còn ADR (Winston), rồi chia story và đưa một story sang triển khai.

## Branch
`Faythpromax/feature/mlb-12-bmad-va-dac-ta-chung`, commit cuối `9f83aec`. Chưa commit (theo yêu cầu): `docs/product-spec.md`, `docs/acceptance.md`, `docs/scenarios.md`, `docs/handoff.md`, `.gitignore`, `_bmad-output/`, `skills-lock.json`, `.claude/skills/`. `.gitignore` đang có thêm 3 dòng (`_bmad/`, `.claude/skills/bmad*/`, `.claude/skills/bmod*/`), chưa rõ ai thêm; chưa chốt commit gì và ignore gì.

## Đã làm
- BMad v7.2.1 (`core-tools`, `method`) cài cho claude-code, phạm vi project, ghim tag (`skills-lock.json`). `/bmad setup` xong: output `_bmad-output`, `repo_topology = monorepo`, `design_system` rỗng. `uv` 0.13.15 cài bằng winget (cả máy). Không chạy `npx skills update`.
- Epic PRD `status: draft` (v1.3.0, sau review 18/12): `_bmad-output/epic-maintenancelab/prd-epic-maintenancelab/prd-epic-maintenancelab.md` (bản gốc cho công cụ BMad). `docs/product-spec.md` là bản sao để đọc; sửa ở bản gốc rồi chép lại. Gồm 82 REQ, 7 INV, 4 OKR, 5 story lát cắt + 1 backlog (Story 6), 4 câu hỏi mở.
- `docs/scenarios.md`: thêm kiểm đồng bộ ở SC02, `expectedRevision` ở SC03, hàng hết phiên web/desktop ở SC05, câu cảnh báo prototype.
- `docs/acceptance.md`: thêm nộp cần ảnh hợp lệ, trả lại bị từ chối với kỹ thuật viên, role trong body, hết phiên, W03 khi có backend; mục 7 ghi quyết định cho chatbot/MCP, offline sync, thanh toán, multi-tenant, kho linh kiện; thêm mục 8 (màn phụ) và mục 9 (bằng chứng).

## Kiểm tra
- `spec_lint.py` trên spec → 0 cảnh báo. Script đối chiếu tạm (đã xóa): 63/63 REQ và 6/6 INV có story. Chạy ngày 17/12.
- `bmad-review` (lens structure, prose, kèm đối chiếu tay) trên `docs/product-spec.md` và diff scenarios/acceptance: 6 mục structure, 6 mục prose, 6 mục consistency; đã sửa ngày 18/12 (xem mục "Đã sửa ngày 18/12"). Quan trọng nhất: REQ-42, INV-2, acceptance mục 4 và SC02 nói mobile hiện cùng ảnh, `analysis_version`, revision, nhưng M08 trong `screens.md` không hiện; và không REQ nào phủ D02 (hàng chờ duyệt).
- Chưa kiểm: không đụng `web/` nên chưa chạy build/lint; chưa chạy tay các ca W06 (từ handoff trước).

## Quyết định
- Dùng `prd-epic` (một epic, năm story lát cắt và một backlog) thay vì `prd`, vì PDF gọi các lát cắt là stories.
- Ảnh: server cần từ một ảnh hợp lệ trở lên (REQ-21); app mobile gửi đúng một ảnh mỗi lần nộp (REQ-63).
- W02 (màn đầu của quản lý) nằm ở Story 2. Màn phụ D04, D05, D06 và Đăng xuất ở M02 có REQ và nằm ở Story 6 (backlog), ngoài SC chính.
- Không làm: multi-tenant, kho linh kiện. Để sau: chatbot/MCP (sau cùng), offline sync nền (khi làm desktop và mobile), thanh toán.
- W03: mock chỉ tạo; backend thật cho sửa cơ bản.
- Chưa có ADR mới nào.

## Đã sửa ngày 18/12
Sau `bmad-review` (adversarial, edge-case, structure, prose) và đối chiếu PDF bài 10 (bảng màn W/D/M, SC01–SC07). Lint 0 cảnh báo; 82/82 REQ và 7/7 INV có story (đã cập nhật 19/12).
- Hạ `status` về `draft`; Story 6 thành backlog ngoài giới hạn 3–5 story của đề.
- INV-2 và REQ-42 thu hẹp theo M08 (mobile chỉ hiện trạng thái, lịch sử, lý do trả lại); thêm REQ-74. Thêm INV-7 (chuyển trạng thái sai nguồn bị từ chối 409).
- Thêm REQ-64 (`expectedRevision` và `requestId` cho Bắt đầu/Nộp/Duyệt/Trả lại), REQ-73 (409), REQ-65 (D02), REQ-66 (nội dung ảnh có xác thực), REQ-67 (lưu `brightness`/`analysis_version`), REQ-68 (giao phiếu hợp lệ), REQ-69 (tải ảnh chỉ khi `in_progress`), REQ-70 (lọc W06), REQ-71 (lịch sử phiếu ở W04), REQ-72 (kỹ thuật viên chỉ xem thiết bị của phiếu mình), REQ-75 (D05 lọc trạng thái), UJ-5 (SC06).
- Sửa REQ-05, 14 (giữ), 21, 25, 28, 29, 32, 34, 37, 43, 49, 50; sửa khớp ma trận, bảng edge case, Instrumentation, Seams, OQ-1/3/4, câu chữ.
- Tác giả đã chốt ngày 18/12: REQ-21 sau trả lại cần ít nhất một ảnh mới; mỗi thiết bị chỉ một phiếu chưa `approved`; `revision` tăng khi đổi trạng thái hoặc nhận ảnh; W02 đếm cả "quá hạn"; `brightness` do mobile đo, server không tính lại. Đã đồng bộ `docs/acceptance.md`, `docs/scenarios.md`, `docs/screens.md` theo PRD.
- Tác giả chốt thêm ngày 19/12: W02 làm sớm (Story 2); mã lỗi khi từ chối (mục "Mã lỗi" trong PRD: 401/403/404/409/413/422; 404 cho phiếu hoặc ảnh không thuộc quyền là đề xuất của tôi, chưa bị phản đối); ảnh tối đa 5 MiB (file CSV/JSON vẫn 5 MB); desktop chỉ quản lý, mobile chỉ kỹ thuật viên, web đưa quản lý tới W02 và kỹ thuật viên tới W06 (REQ-77 đến REQ-79); mọi mốc thời gian theo UTC (REQ-80).
- Chưa sửa, để tính khi triển khai: thời hạn token và thu hồi khi đăng xuất, phân trang danh sách, đổi hạn/gán lại/hủy phiếu, ảnh mồ côi giữa DB và kho ảnh, kiểm magic bytes ảnh, đăng nhập lại bằng tài khoản khác khi đang giữ ảnh, idempotency chi tiết (khóa, thứ tự kiểm, đồng thời), ảnh làm tăng revision và có sinh event không, seed P004 chưa có ảnh, `brightness` ngoài 0–255, giới hạn số ảnh phía server, REQ riêng cho camera và token. Nên đưa vào ADR 0006.

## Blocker / rủi ro
- Câu hỏi mở trong spec: OQ-1 (quá hạn có thành tiêu chí không), OQ-2 (seed `dueAt` lệch PDF; mock có 6 thiết bị, MVP cần 10), OQ-3 (ánh xạ mã lỗi sang `ApiErrorKind`; mã HTTP đã chốt), OQ-4 (chỗ lưu hai loại ghi chú).
- Ba nhãn giả định chưa xác nhận: REQ-06, REQ-55, bảng Seams.
- Backend chưa có; mọi key result cần backend thật. Kết quả trên mock không tính là live.
- Tồn từ W06: W07, W02, W04 vẫn `Placeholder`; `dueNote` so chuỗi UTC với giờ địa phương (Minor 1 cũ); chưa chạy tay các ca W06. `stash@{0}` hiện là WIP trên `dev` (`1f36735`, W06 `Closes #7`), chưa xem nội dung.

## Bước tiếp
1. (Đã xong 18/12) PRD, acceptance, scenarios, screens đã đồng nhất. Sửa PRD ở bản gốc rồi chép sang `docs/product-spec.md`.
2. Mở chat mới cho Winston (`/bmad-agent-architect`): viết ADR bằng tiếng Việt ở `docs/decisions/0006-...` theo mẫu 0005. Ứng viên: máy trạng thái cùng duyệt/nộp idempotent bằng `expectedRevision`; ba app dùng chung phiếu và API, quyền kiểm ở server; ánh xạ mã lỗi so với `ApiErrorKind` (OQ-3); chỗ lưu ghi chú (OQ-4). Đầu vào: trang "Hợp đồng dữ liệu và API" trong PDF.
3. Thêm dòng cho `docs/product-spec.md` vào `docs/context-map.md`.
4. Sau ADR: Sofia (`bmad-agent-po`) lập story; chọn một story cho `bmad-build` và ghi issue ID, branch.

## Mở phiên sạch
Nạp: `docs/handoff.md`, `docs/product-spec.md`. Theo `docs/context-map.md`.
