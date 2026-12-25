---
title: "MaintenanceLab: Epic PRD, đi trọn một phiếu kiểm tra"
template: prd-epic
label: "Epic PRD"
version: 1.4.0
status: draft
created: 2026-12-16
updated: 2026-12-19
sources:
  - docs/brief.md
  - docs/screens.md
  - docs/scenarios.md
  - docs/acceptance.md
  - docs/decisions/0005-quay-lai-nguong-anh-toi-60.md
  - web/src/mock/data.ts
  - web/src/mock/api.ts
  - CLAUDE.md (mục "Quy tắc nghiệp vụ")
  - AI-Agent-Web-Delivery-Checklist.pdf (bài 10, trang "Quyền, trạng thái và dữ liệu mẫu" và "Hợp đồng dữ liệu và API"; các trang màn hình Web, Desktop, Mobile; kịch bản SC01–SC07)
---

# MaintenanceLab: Epic PRD, đi trọn một phiếu kiểm tra

## Table of Contents

- [Context](#context)
- [Invariants](#invariants)
- [Journeys and flows](#journeys-and-flows)
- [Requirements](#requirements)
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes)
- [Instrumentation](#instrumentation)
- [Seams](#seams)
- [Chunky story slice map](#chunky-story-slice-map)
- [Open questions](#open-questions)

## Context

Dành cho người quyết định sản phẩm, kiến trúc sư (Winston) và agent lập trình. Mã màn: W là web, D là desktop, M là mobile; SC là kịch bản trong [scenarios.md](../../../docs/scenarios.md). Epic này đứng riêng, không có PRD cha, nên phần này mang bản rút gọn của những gì một PRD cha sẽ chốt. Nguồn: [brief](../../../docs/brief.md), [đặc tả màn](../../../docs/screens.md), [kịch bản](../../../docs/scenarios.md), [tiêu chí nghiệm thu](../../../docs/acceptance.md).

**Vấn đề và người gặp.** Công ty có nhiều máy cần kiểm tra định kỳ. **Quản lý** chịu trách nhiệm đảm bảo việc kiểm tra đã được làm, nhưng giao việc và nhận ảnh đang rời rạc, nên không biết ai đang làm gì, khó biết ảnh thuộc thiết bị nào và phiếu nào, và khó biết phiếu nào đã được duyệt. Họ mất thời gian (hỏi từng người, lục tin nhắn), mất bằng chứng (không chứng minh được một thiết bị đã được kiểm) và mất khả năng phát hiện việc quá hạn (xem OQ-1). **Kỹ thuật viên** gặp vấn đề thứ hai, nhẹ hơn: không có nơi rõ ràng để biết được giao việc gì, gửi ảnh ở đâu, và bị trả lại vì lý do gì. Họ mất công làm lại và hỏi lại.

**Sản phẩm là gì.** Một hệ thống có lịch sử rõ ràng cho một phiếu kiểm tra, từ lúc giao tới lúc duyệt. Web phân công và theo dõi, desktop kiểm tra và duyệt, mobile làm tại hiện trường; cả ba dùng chung phiếu và API. Hiện mới có web mock. Trong MVP: một tổ chức, hai vai trò, 10 thiết bị và 6 phiếu demo.

**Ngoài epic này.** Chatbot và MCP (làm sau cùng, khi ba app chạy xuyên suốt). Offline sync chạy nền (khi bắt đầu làm desktop và mobile). Thanh toán (để sau). Nhiều công ty và kho linh kiện (không bao giờ).

**Ngoài các kịch bản SC chính nhưng vẫn sẽ thêm vào:** nhập và xuất CSV hoặc JSON (D04), báo cáo (D05), cấu hình và phiên bản (D06), và nút Đăng xuất ở M02. Chúng có REQ (REQ-51 đến REQ-62 và REQ-75) và có story riêng (Story 6), nhưng không thuộc OKR-1 đến OKR-4 và không nằm trong SC01 đến SC06. Tổng quan công việc (W02) là màn đầu của quản lý sau khi đăng nhập nên làm sớm, ở Story 2 (REQ-49, REQ-50).

**Mục tiêu:** chứng minh luồng chính chạy được từ đầu đến cuối bằng một phiếu thật, chứ không chỉ ba màn demo rời rạc. "Phiếu thật" nghĩa là chạy trên backend thật; tác giả đang chuẩn bị làm backend, nên các key result chỉ chấm được sau đó. Người chấm là tác giả, chấm bằng [acceptance.md](../../../docs/acceptance.md) và các kịch bản SC01 đến SC06, mỗi tiêu chí có bằng chứng (ảnh màn hình, log, ID phiếu).

| OKR | Đo gì | Hiện nay | Passable (sàn để giao) | Good (mục tiêu) | Excellent (tầm xa) |
|---|---|---|---|---|---|
| **OKR-1 — Biết ai đang làm gì** | Một phiếu đi `assigned → in_progress → submitted → approved` và W06 hiện đúng trạng thái ở mọi bước | Chỉ có web mock | Một phiếu tạo mới bằng W05 (không seed sẵn) đi đủ bốn trạng thái, W06 đúng ở cả bốn bước | Thêm luồng trả lại (SC04), W06 đúng ở mọi bước, với cả tech-a và tech-b | W06, D02 và M02/M08 đều đúng ở mọi bước, chạy lại được bằng test tự động |
| **OKR-2 — Ảnh đúng thiết bị, đúng phiếu** | Ảnh nộp hiện ở chi tiết đúng phiếu, kèm người nộp và thời điểm | Chưa có ảnh | Ảnh chụp bằng camera thật hiện ở W07 và D03 của đúng phiếu, kèm người nộp và thời điểm | Sau khi bị trả lại, D03 hiện tất cả ảnh, ảnh mới nhất ở trước, ảnh cũ còn nguyên; hiện `brightness` và `analysis_version` | Từ một ảnh truy ngược được thiết bị, phiếu, người nộp, thời điểm |
| **OKR-3 — Biết phiếu nào đã duyệt** | Mỗi duyệt hoặc trả lại có đúng một event ghi người làm và lúc nào | Chưa có duyệt | Mỗi duyệt hoặc trả lại có đúng một event, đúng người, đúng lúc; trả lại không lý do bị chặn | Bấm Duyệt hai lần hoặc dùng revision cũ vẫn chỉ một event; D03 báo "Phiếu đã thay đổi" (409) | Gửi lại sau khi mất phản hồi (SC05 bước 4) cũng không tạo event trùng |
| **OKR-4 — Đúng quyền** | Kỹ thuật viên khác không xem được phiếu hay ảnh người kia; kỹ thuật viên gọi duyệt bị server từ chối | Mock: `listTickets` lọc theo quyền; `createDevice` chưa kiểm role | tech-b đoán đúng ID P001 nhận 403/404 và không thấy ảnh hay lịch sử; kỹ thuật viên gọi duyệt bị từ chối ở server | Mọi lệnh ghi từ chối role sai khi gọi thẳng API không qua UI; chưa đăng nhập thì 401 | Sửa role trong body bị bỏ qua; các ca từ chối chạy lại được bằng test tự động |

Chỉ số đối trọng: kết quả chạy trên mock không được ghi là kết quả live (thiếu tài khoản hay thiết bị thật thì ghi "bị chặn"); ẩn nút trên giao diện không tính là bằng chứng bảo mật; không xóa hay sửa event để "làm đúng" lịch sử.

Từng màn được đặc tả trong [screens.md](../../../docs/screens.md). Danh từ dùng chung và sơ đồ trạng thái của phiếu nằm ở mục [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes).

**Cách đi (tác giả đồng ý):** làm một lát cắt mỏng đi trọn bốn trạng thái trước để đạt Passable, rồi mới mở rộng lên Good và Excellent.

## Invariants

Quy tắc đúng hoặc sai, mọi story phải giữ. Câu chữ EARS do John soạn từ các ý tác giả đã xác nhận.

- **INV-1 — Server quyết định:** Server shall kiểm lại quyền, trạng thái và revision của mọi thao tác ghi.
- **INV-2 — Ba app, một sự thật:** Web, desktop và mobile shall hiển thị trạng thái và lịch sử của một phiếu lấy từ cùng một API.
- **INV-3 — QR không đổi trạng thái:** WHEN kỹ thuật viên quét QR, hệ thống shall giữ nguyên trạng thái phiếu; chỉ thao tác Bắt đầu đổi `assigned` sang `in_progress`.
- **INV-4 — Ảnh tối chỉ cảnh báo:** IF `brightness` của ảnh dưới 60, THEN app mobile shall chỉ hiện cảnh báo chụp lại và không kết luận thiết bị hỏng ([ADR 0005](../../../docs/decisions/0005-quay-lai-nguong-anh-toi-60.md)).
- **INV-5 — Duyệt chỉ ở desktop:** Giao diện duyệt và trả lại shall chỉ có ở desktop (D03); màn chi tiết phiếu trên web (W07) chỉ để xem.
- **INV-6 — Trả lại giữ lịch sử:** IF quản lý trả lại một phiếu, THEN hệ thống shall giữ nguyên mọi event và ảnh cũ và không tạo phiếu mới.
- **INV-7 — Chuyển trạng thái đúng nguồn:** IF lệnh chuyển trạng thái đến khi phiếu sai trạng thái nguồn trong sơ đồ, THEN server shall từ chối (409) và không ghi event.

## Journeys and flows
Soạn từ các kịch bản SC01 đến SC06 của tác giả; chi tiết từng bước ở [scenarios.md](../../../docs/scenarios.md). Cuối mỗi bước ghi các REQ mà nó thực hiện.

- **UJ-1 — Quản lý giao đúng phiếu cho đúng người** (SC01). Quản lý đăng nhập trên web và vào W02 (REQ-47, REQ-48, REQ-79), tạo thiết bị TB-001 và tải mã QR (REQ-01, REQ-03, REQ-04). Quản lý chọn TB-001, tech-a và hạn rồi lưu (REQ-07, REQ-09, REQ-10, REQ-68). Quản lý thấy phiếu P001 ở trạng thái `assigned` và một event tạo phiếu do mình làm (REQ-08, REQ-12). tech-a thấy P001, tech-b không thấy (REQ-11, REQ-13).
- **UJ-2 — Kỹ thuật viên làm và nộp phiếu** (SC02, SC05). Nguyễn Văn A (tech-a) đăng nhập trên điện thoại (REQ-47, REQ-48, REQ-78), chọn P001 và quét QR đúng thiết bị TB-001 (REQ-14, REQ-15). A bấm Bắt đầu rồi chụp ảnh thật (REQ-16, REQ-17, REQ-18). Ảnh tối thì A chọn Chụp lại hoặc Giữ ảnh (REQ-19). A tải ảnh lên và nộp, kèm ghi chú (REQ-20 đến REQ-23, REQ-27, REQ-63, REQ-67, REQ-69). Mất mạng thì ảnh được giữ và có nút Thử lại (REQ-24, REQ-25, REQ-26). Phiếu thành `submitted`.
- **UJ-3 — Quản lý duyệt phiếu** (SC03). Quản lý mở hàng chờ duyệt trên desktop và xem ảnh kèm lịch sử (REQ-65, REQ-37, REQ-38, REQ-66). Quản lý bấm Duyệt (REQ-30, REQ-31, REQ-32). Web và desktop cùng hiện `approved` với cùng lịch sử (REQ-42); mobile hiện trạng thái và lịch sử (REQ-74).
- **UJ-4 — Bổ sung sau khi bị trả lại** (SC04). Quản lý trả lại phiếu kèm lý do (REQ-33, REQ-34, REQ-35). tech-a thấy lý do (REQ-28), chụp thêm ảnh và nộp lại (REQ-20 đến REQ-23). Quản lý duyệt sau đó (REQ-30). Lịch sử và ảnh cũ còn nguyên (REQ-36).
- **UJ-5 — Sai quyền và QR lệch** (SC06). tech-b nhập thẳng ID P001 thì bị từ chối và không thấy ảnh hay lịch sử (REQ-13, REQ-66). tech-a quét QR TB-002 khi làm P001 thì thấy "Lệch thiết bị" (REQ-15). Kỹ thuật viên gọi duyệt thì server từ chối; role gửi trong body bị bỏ qua (REQ-39, REQ-45).

```mermaid
flowchart LR
    A[Quản lý giao phiếu · Story 2] --> B[Kỹ thuật viên bắt đầu · Story 3]
    B --> C[Chụp và nộp · Story 3]
    C --> D{Quản lý xem ảnh · Story 4}
    D -->|Duyệt| E[approved]
    D -->|Trả lại kèm lý do| B
```

## Requirements
Soạn từ docs và PDF của tác giả, chờ tác giả kiểm thiếu hoặc thừa. Mỗi dòng là một câu EARS (mẫu WHEN/IF/WHILE … shall, từ khóa giữ tiếng Anh); chi tiết từng màn nằm ở [screens.md](../../../docs/screens.md), không chép lại ở đây. REQ-10 và REQ-46 theo quyết định của tác giả và hợp đồng dữ liệu trong PDF; REQ-06 còn là giả định (xem dưới).

### Thiết bị và QR
- **REQ-01 — Tạo thiết bị:** WHEN quản lý lưu form thiết bị hợp lệ, server shall tạo thiết bị có mã, tên và vị trí.
- **REQ-02 — Mã thiết bị trùng:** IF mã thiết bị đã có, không phân biệt chữ hoa và chữ thường, THEN server shall từ chối lưu và trả lỗi `duplicate` (409).
- **REQ-03 — QR chỉ chứa mã:** WHEN quản lý tải mã QR của một thiết bị, web shall sinh QR chỉ chứa mã thiết bị, không chứa token hay quyền.
- **REQ-04 — QR không tạo phiếu:** IF quản lý tạo hoặc tải mã QR, THEN server shall không tạo phiếu cho thiết bị đó.
- **REQ-05 — Quyền của quản lý:** IF người không phải quản lý tạo thiết bị, sửa thiết bị hoặc giao phiếu, THEN server shall từ chối (403).
- **REQ-06 — Sửa cơ bản thiết bị:** WHERE backend thật chạy, WHEN quản lý lưu thay đổi tên hoặc vị trí thiết bị, server shall cập nhật thiết bị.

[ASSUMPTION: ở REQ-06, "sửa cơ bản" gồm tên và vị trí, không đổi mã thiết bị.]
- **REQ-71 — Lịch sử phiếu của thiết bị:** WHEN quản lý mở chi tiết một thiết bị, web shall hiện các phiếu đã có của thiết bị đó (W04).

### Giao và nhận phiếu
- **REQ-07 — Giao phiếu:** WHEN quản lý lưu phiếu có thiết bị, kỹ thuật viên và hạn hợp lệ, server shall tạo phiếu ở trạng thái `assigned`.
- **REQ-08 — Event tạo phiếu:** WHEN server tạo phiếu, server shall ghi một event "tạo phiếu" với quản lý đó là người làm và trạng thái trước để trống.
- **REQ-09 — Form giao phiếu sai:** IF form giao phiếu thiếu kỹ thuật viên, thiếu hạn hoặc sai hạn, THEN web shall báo lỗi tại ô đó và không lưu.
- **REQ-10 — Hạn theo UTC:** Server shall lưu hạn của phiếu theo UTC.
- **REQ-80 — Mốc thời gian UTC:** Server shall tính quá hạn, ngày tạo phiếu và khoảng ngày báo cáo theo UTC, gồm cả ngày kết thúc.
- **REQ-11 — Danh sách theo quyền:** WHEN người dùng xin danh sách phiếu, server shall trả mọi phiếu cho quản lý và chỉ phiếu của mình cho kỹ thuật viên.
- **REQ-12 (OKR-1) — Hiện trạng thái hiện tại:** WHEN người dùng làm mới danh sách phiếu, web shall hiện trạng thái hiện tại của từng phiếu.
- **REQ-13 — Đoán ID phiếu:** IF kỹ thuật viên mở phiếu không giao cho mình, THEN server shall trả 404 và không trả ảnh hay lịch sử.
- **REQ-49 — Tổng quan theo trạng thái:** WHEN quản lý mở tổng quan, web shall hiện số phiếu mỗi trạng thái và số phiếu quá hạn từ API danh sách phiếu.
- **REQ-50 — Bấm số để lọc:** WHEN quản lý bấm một số trên tổng quan, web shall mở danh sách phiếu đã lọc theo trạng thái hoặc quá hạn đó.
- **REQ-68 — Giao phiếu hợp lệ ở server:** IF lệnh giao phiếu sai người nhận, thiết bị hoặc hạn, THEN server shall từ chối lệnh đó (422).
- **REQ-81 — Thiết bị đã có phiếu mở:** IF thiết bị đã có phiếu chưa `approved`, THEN server shall từ chối lệnh giao phiếu (409).
- **REQ-70 — Lọc danh sách phiếu:** WHEN người dùng lọc danh sách phiếu theo trạng thái, người nhận hoặc quá hạn, web shall chỉ hiện phiếu khớp bộ lọc (W06).
- **REQ-72 — Thiết bị theo phiếu được giao:** WHEN kỹ thuật viên xin thông tin thiết bị, server shall chỉ trả thiết bị có trong phiếu giao cho họ.

Đã chốt (tác giả, 18/12): ở REQ-68, "sai" gồm người nhận không phải kỹ thuật viên, thiết bị không tồn tại hoặc không còn dùng, và hạn đã qua; thiết bị đã có phiếu chưa `approved` xử lý ở REQ-81. Nhờ mỗi thiết bị chỉ có một phiếu mở, quét QR ở M02 (REQ-14) xác định được đúng một phiếu. Ở REQ-49 và REQ-50, W02 đếm cả phiếu quá hạn theo PDF; screens.md đã cập nhật theo.

### Thực hiện và nộp bằng mobile
- **REQ-14 — Quét QR đúng:** WHEN kỹ thuật viên quét QR đúng thiết bị của phiếu được giao, app mobile shall mở chi tiết phiếu đó.
- **REQ-15 — QR lệch:** IF mã QR khác thiết bị của phiếu, THEN app mobile shall báo "Lệch thiết bị" và không gắn gì vào phiếu.
- **REQ-16 — Bắt đầu:** WHEN kỹ thuật viên được giao bấm Bắt đầu ở phiếu `assigned`, server shall chuyển phiếu sang `in_progress`.
- **REQ-17 — Ảnh từ camera thật:** App mobile shall chỉ nhận ảnh nộp từ camera Android, không dùng ảnh gắn sẵn.
- **REQ-18 — Camera không dùng được:** IF quyền camera bị từ chối hoặc camera lỗi, THEN app mobile shall hiện lý do và cho mở cài đặt hoặc Thử lại.
- **REQ-19 — Ảnh tối:** IF `brightness` của ảnh dưới 60, THEN app mobile shall hiện cảnh báo và cho chọn Chụp lại hoặc Giữ ảnh.
- **REQ-20 — Dung lượng ảnh:** IF ảnh lớn hơn 5 MiB, THEN server shall từ chối ảnh (413); ảnh từ 5 MiB trở xuống hợp lệ về dung lượng.
- **REQ-76 — Định dạng ảnh:** IF ảnh không phải JPEG hay PNG, THEN server shall từ chối ảnh (422).
- **REQ-21 — Nộp cần ảnh:** IF phiếu chưa có ảnh hợp lệ từ lần trả lại gần nhất, THEN server shall từ chối lệnh nộp (422).
- **REQ-22 — Nộp sau khi lưu ảnh:** App mobile shall chỉ gọi lệnh nộp sau khi server xác nhận đã lưu ảnh.
- **REQ-23 — Nộp phiếu:** WHEN kỹ thuật viên được giao nộp phiếu `in_progress` có ảnh hợp lệ, server shall chuyển phiếu sang `submitted`.
- **REQ-24 — Mất mạng khi gửi:** IF mất mạng khi tải ảnh lên, THEN app mobile shall giữ ảnh và ghi chú, hiện nút Thử lại và không báo đã nộp.
- **REQ-25 — Gửi lại không trùng:** WHEN app mobile gửi lại ảnh hoặc lệnh nộp có cùng `requestId`, server shall trả kết quả cũ, không tạo ảnh hay event trùng.
- **REQ-26 — Hết phiên khi nộp:** IF token hết hạn khi kỹ thuật viên nộp, THEN app mobile shall yêu cầu đăng nhập lại rồi gửi tiếp mà không mất ảnh.
- **REQ-27 — Ghi chú nộp:** WHEN kỹ thuật viên nộp phiếu kèm ghi chú, server shall lưu ghi chú cùng lần nộp.
- **REQ-28 — Hiện lý do trả lại:** WHILE phiếu `in_progress` đã bị trả lại và chưa nộp lại, app mobile shall hiện lý do của lần trả lại gần nhất.
- **REQ-29 — Ghi trên phiếu người khác:** IF kỹ thuật viên không được giao phiếu gọi Bắt đầu, tải ảnh hoặc nộp, THEN server shall từ chối (404).
- **REQ-82 — Quản lý không ghi thay:** IF quản lý gọi Bắt đầu, tải ảnh hoặc nộp, THEN server shall từ chối (403).
- **REQ-63 — Một ảnh mỗi lần nộp:** WHEN kỹ thuật viên nộp phiếu, app mobile shall gửi đúng một ảnh trong mỗi lần nộp.
- **REQ-67 — Lưu số đo của ảnh:** WHEN app mobile tải ảnh lên kèm `brightness` và `analysis_version`, server shall lưu nguyên hai giá trị cùng ảnh.
- **REQ-69 — Tải ảnh đúng trạng thái:** IF phiếu không ở `in_progress`, THEN server shall từ chối ảnh tải lên (409).

Đã chốt (tác giả, 18/12): ở REQ-21, ảnh trước lần trả lại không tính cho lần nộp lại; ở REQ-67, `brightness` do app mobile đo và server không tính lại.

### Duyệt, trả lại và lịch sử
- **REQ-30 — Duyệt:** WHEN quản lý duyệt phiếu `submitted` kèm `expectedRevision` khớp, server shall chuyển phiếu sang `approved`.
- **REQ-31 (OKR-3) — Một event cho mỗi duyệt hoặc trả lại:** WHEN quản lý duyệt hoặc trả lại một phiếu, server shall ghi đúng một event có người làm và thời điểm.
- **REQ-32 — Lệnh ghi lặp:** IF lệnh ghi đến lần hai với cùng `requestId`, THEN server shall trả kết quả cũ, không ghi thêm event.
- **REQ-33 — Trả lại:** WHEN quản lý trả lại phiếu `submitted` kèm lý do, server shall chuyển phiếu sang `in_progress`.
- **REQ-34 — Lý do bắt buộc:** IF lý do trả lại để trống hoặc chỉ có khoảng trắng, THEN server shall từ chối lệnh trả lại (422).
- **REQ-35 — Nội dung event:** WHEN server đổi trạng thái phiếu, server shall ghi một event có người làm, thời điểm, trạng thái trước và sau, lý do nếu có.
- **REQ-36 — Lịch sử bất biến:** Server shall không sửa hoặc xóa event đã ghi.
- **REQ-37 — Mọi ảnh của phiếu:** WHEN quản lý mở phiếu có nhiều ảnh, web và app desktop shall hiện tất cả ảnh của phiếu, ảnh mới nhất ở trước.
- **REQ-38 (OKR-2) — Ảnh kèm người nộp:** WHEN quản lý mở chi tiết phiếu trên web hoặc desktop, app shall hiện ảnh của phiếu kèm người nộp và thời điểm nộp.
- **REQ-39 (OKR-4) — Quyền duyệt:** IF người dùng không phải quản lý gọi lệnh duyệt hoặc trả lại, THEN server shall từ chối lệnh đó (403).
- **REQ-40 — Chỉ phiếu `submitted`:** IF phiếu không ở trạng thái `submitted`, THEN server shall từ chối lệnh duyệt và trả lại (409).
- **REQ-41 — Phiếu `approved` không sửa:** WHILE phiếu ở trạng thái `approved`, server shall từ chối mọi thao tác thay đổi phiếu (409).
- **REQ-46 — Event cùng giao dịch:** WHEN server đổi trạng thái phiếu, server shall ghi event trong cùng giao dịch với việc đổi.
- **REQ-65 — Hàng chờ duyệt:** WHEN quản lý mở hàng chờ duyệt, app desktop shall liệt kê các phiếu `submitted`, lấy từ cùng API với web (D02).
- **REQ-66 — Nội dung ảnh có xác thực:** IF người dùng không có quyền với phiếu chứa ảnh, THEN server shall từ chối tải nội dung ảnh (404).

### Dùng chung ba app
- **REQ-42 — Cùng dữ liệu ba app:** WHEN phiếu đổi, web và desktop shall hiện cùng trạng thái, ảnh, `analysis_version`, revision và lịch sử sau khi làm mới.
- **REQ-43 — Hết phiên ở web và desktop:** IF token hết hạn khi web hoặc desktop gọi API, THEN app shall đưa người dùng về đăng nhập và không báo lỗi ảnh.
- **REQ-44 — Chưa đăng nhập:** IF yêu cầu không mang đăng nhập hợp lệ, THEN server shall trả 401.
- **REQ-45 — Role từ phiên đã xác thực:** WHEN server nhận yêu cầu có role trong body, server shall lấy role từ phiên đã xác thực, không lấy từ body.
- **REQ-64 — Revision và requestId:** WHEN app gửi lệnh Bắt đầu, Nộp, Duyệt hoặc Trả lại, lệnh shall mang `expectedRevision` và `requestId`.
- **REQ-73 — Revision lệch:** IF `expectedRevision` lệch và `requestId` mới, THEN server shall trả 409 và không ghi event.
- **REQ-74 — Mobile sau khi làm mới:** WHEN phiếu đổi, app mobile shall hiện (M08) cùng trạng thái, lịch sử và lý do trả lại sau khi làm mới.

Đã chốt (tác giả, 18/12): ở REQ-64, `revision` tăng mỗi lần phiếu đổi trạng thái hoặc nhận ảnh; chi tiết kỹ thuật chốt trong ADR của Winston.

### Đăng nhập
- **REQ-47 — Đăng nhập:** WHEN người dùng gửi email và mật khẩu đúng, server shall cấp token đăng nhập ngắn hạn.
- **REQ-48 — Đăng nhập sai:** IF email hoặc mật khẩu sai, THEN server shall từ chối đăng nhập và trả lỗi `credentials` (401).
- **REQ-77 — Desktop chỉ cho quản lý:** IF tài khoản không phải quản lý đăng nhập app desktop, THEN app desktop shall từ chối vào và không giữ token.
- **REQ-78 — Mobile chỉ cho kỹ thuật viên:** IF tài khoản không phải kỹ thuật viên đăng nhập app mobile, THEN app mobile shall từ chối vào và không giữ token.
- **REQ-79 — Vào đúng màn:** WHEN đăng nhập thành công ở web, web shall đưa quản lý tới W02 và kỹ thuật viên tới W06.

### Màn phụ (ngoài các kịch bản SC chính)
- **REQ-51 — Xem trước khi nhập:** WHEN quản lý chọn file CSV hoặc JSON, app desktop shall hiện bảng xem trước kèm lỗi từng dòng trước khi nhập.
- **REQ-52 — Nhập tất cả hoặc không:** IF file có dòng lỗi, THEN app desktop shall không nhập dòng nào.
- **REQ-53 — Giới hạn file tạm:** IF file lớn hơn 5 MB, THEN app desktop shall từ chối file.
- **REQ-54 — File chỉ là dữ liệu:** App desktop shall đọc nội dung file chỉ như dữ liệu và không chạy nội dung đó.
- **REQ-55 — Xuất dữ liệu:** WHEN quản lý bấm Xuất, app desktop shall ghi dữ liệu ra file CSV hoặc JSON.
- **REQ-56 — Báo cáo theo trạng thái:** WHEN quản lý chọn khoảng ngày, app desktop shall hiện số phiếu theo từng trạng thái có ngày tạo trong khoảng đó.
- **REQ-75 — Báo cáo lọc theo trạng thái:** WHEN quản lý chọn thêm một trạng thái ở báo cáo, app desktop shall chỉ hiện số phiếu của trạng thái đó, lấy từ API.
- **REQ-57 — Khoảng ngày sai:** IF ngày bắt đầu sau ngày kết thúc, THEN app desktop shall báo lỗi tại ô ngày và không tải báo cáo.
- **REQ-58 — Xuất báo cáo:** WHEN quản lý bấm Xuất CSV hoặc JSON ở báo cáo, app desktop shall ghi báo cáo đang xem ra file.
- **REQ-59 — Địa chỉ API sai định dạng:** IF địa chỉ API sai định dạng, THEN app desktop shall báo lỗi tại ô địa chỉ và giữ cấu hình cũ.
- **REQ-60 — Đổi địa chỉ API:** WHEN quản lý lưu địa chỉ API mới, app desktop shall yêu cầu đăng nhập lại.
- **REQ-61 — Đăng xuất ở desktop:** WHEN người dùng bấm Đăng xuất ở app desktop, app desktop shall kết thúc phiên và mở màn đăng nhập.
- **REQ-62 — Đăng xuất ở mobile:** WHEN kỹ thuật viên bấm Đăng xuất ở app mobile, app mobile shall kết thúc phiên và mở màn đăng nhập.

[ASSUMPTION: ở REQ-55, dữ liệu xuất từ D04 là danh sách thiết bị; screens.md chỉ ghi "xuất dữ liệu ra file".]

## Rules, edge cases and failure modes

**Danh từ dùng chung** (cùng chữ trong mọi tài liệu)

| Danh từ | Là gì | Trạng thái chính | Nơi giữ bản ghi |
|---|---|---|---|
| **Người dùng** | Tài khoản đăng nhập; có một vai trò, `manager` hoặc `technician`. | Không có vòng đời trong MVP | Server (`users`) |
| **Thiết bị** | Máy cần kiểm tra định kỳ, có mã `TB-nnn`, tên, vị trí. | Đang dùng hoặc không (`active`) | Server (`assets`) |
| **Mã QR** | Hình chứa đúng mã thiết bị; không chứa token hay quyền. | Không có | Sinh từ mã thiết bị, không có bản ghi riêng |
| **Phiếu** | Một lần kiểm tra một thiết bị, giao cho một kỹ thuật viên, có hạn (`due_at`, UTC) và `revision`. Lệnh Bắt đầu, Nộp, Duyệt và Trả lại mang `expectedRevision` và `requestId`; revision lệch thì bị từ chối (REQ-64, REQ-73). Mã `P###`. | `assigned`, `in_progress`, `submitted`, `approved` | Server (`inspections`) |
| **Ảnh** | Ảnh chụp bằng camera thật, thuộc đúng một phiếu; có `brightness` (0–255) và `analysis_version`; tối đa 5 MiB, JPEG hoặc PNG. | Không có | Server (`photos` và kho lưu ảnh) |
| **Event** | Một dòng lịch sử: ai làm gì, lúc nào, từ trạng thái nào sang trạng thái nào, lý do nếu có. Chỉ thêm, không sửa hay xóa. | Không có | Server (`inspection_events`) |
| **Ghi chú** | Hai loại: của quản lý lúc giao (W05) và của kỹ thuật viên lúc nộp (M07). | Không có | Server: ghi chú giao ở `inspections.note` ([ADR 0007](../../../docs/decisions/0007-ghi-chu-giao-phieu-va-route-ky-thuat-vien.md)), ghi chú nộp ở `reason` của event `submitted` ([ADR 0009](../../../docs/decisions/0009-ghi-chu-nop-va-gioi-han-anh.md)) |

```mermaid
stateDiagram-v2
    [*] --> assigned: quản lý giao phiếu
    assigned --> in_progress: Bắt đầu (kỹ thuật viên được giao)
    in_progress --> submitted: Nộp (cần ít nhất một ảnh hợp lệ)
    submitted --> approved: Duyệt (quản lý)
    submitted --> in_progress: Trả lại (quản lý, bắt buộc có lý do)
    approved --> [*]
```

"Quá hạn" không phải trạng thái: một phiếu quá hạn khi `due_at` đã qua và trạng thái còn `assigned` hoặc `in_progress`. Mọi mốc thời gian tính theo UTC (REQ-80).

**Mã lỗi khi từ chối** (mã HTTP đã chốt; ánh xạ sang `ApiErrorKind` còn ở OQ-3)

| Mã | Dùng khi |
|---|---|
| 401 | Chưa đăng nhập, token hết hạn, sai email hoặc mật khẩu |
| 403 | Đã đăng nhập nhưng sai vai trò với lệnh (ví dụ kỹ thuật viên duyệt, quản lý nộp) |
| 404 | Phiếu hoặc ảnh không thuộc quyền của người gọi; không lộ là có tồn tại |
| 409 | Sai trạng thái nguồn, revision lệch, mã thiết bị trùng, thiết bị đã có phiếu chưa `approved` |
| 413 | Ảnh lớn hơn 5 MiB |
| 422 | Dữ liệu sai: thiếu ảnh khi nộp, ảnh không phải JPEG hay PNG, lý do trả lại trống, giao phiếu sai người nhận hoặc hạn |

| Tình huống | Sản phẩm làm gì | REQ |
|---|---|---|
| Mã thiết bị trùng | Từ chối lưu, trả lỗi `duplicate` (409) | REQ-02 |
| Quét QR của thiết bị khác | Báo "Lệch thiết bị", không gắn vào phiếu | REQ-15 |
| Quyền camera bị từ chối hoặc camera lỗi | Hiện lý do, cho mở cài đặt hoặc Thử lại | REQ-18 |
| Ảnh tối (`brightness` dưới 60) | Cảnh báo, cho Chụp lại hoặc Giữ ảnh; không chặn nộp | REQ-19 |
| Ảnh quá 5 MiB hoặc sai định dạng | Server từ chối ảnh: 413 nếu quá 5 MiB, 422 nếu sai định dạng | REQ-20, REQ-76 |
| Nộp khi chưa có ảnh hợp lệ | Server từ chối (422) | REQ-21 |
| Mất mạng khi gửi | Không báo đã nộp; giữ ảnh và ghi chú; nút Thử lại | REQ-24 |
| Server đã lưu nhưng app không nhận phản hồi | Gửi lại trả kết quả cũ, không tạo trùng | REQ-25 |
| Token hết hạn khi nộp (mobile) | Đăng nhập lại rồi gửi tiếp, không mất ảnh | REQ-26 |
| Token hết hạn (web, desktop) | Về đăng nhập, không coi là ảnh hỏng | REQ-43 |
| Bấm Duyệt hai lần hoặc revision cũ | Cùng `requestId`: trả kết quả cũ; revision cũ: 409; không ghi thêm event | REQ-32, REQ-73 |
| Trả lại không lý do | Server từ chối (422) | REQ-34 |
| Kỹ thuật viên khác đoán đúng ID phiếu | 404, không ảnh, không lịch sử | REQ-13 |
| Kỹ thuật viên gọi duyệt hoặc trả lại | Server từ chối (403) | REQ-39 |
| Chưa đăng nhập | 401 | REQ-44 |
| Người không phải quản lý tạo hoặc sửa thiết bị, giao phiếu | Server từ chối (403) | REQ-05 |
| Người không được giao (kể cả quản lý) bắt đầu, tải ảnh hoặc nộp | Server từ chối (403 với quản lý, 404 với kỹ thuật viên khác) | REQ-29, REQ-82 |
| Duyệt hoặc trả lại phiếu không ở `submitted` | Server từ chối (409) | REQ-40 |
| Bắt đầu hoặc nộp khi phiếu không ở trạng thái nguồn | Server từ chối (409), không ghi event | INV-7 |
| Tải nội dung ảnh của phiếu không có quyền | Server từ chối (404) | REQ-66 |
| Yêu cầu mang role trong body | Server lấy role từ phiên đã xác thực | REQ-45 |
| Sai email hoặc mật khẩu | Server từ chối, trả lỗi `credentials` (401) | REQ-48 |
| Phiếu đã `approved` | Không sửa được, server từ chối (409) | REQ-41 |
| Kỹ thuật viên đăng nhập app desktop, hoặc quản lý đăng nhập app mobile | App từ chối vào, không giữ token | REQ-77, REQ-78 |
| Giao phiếu cho thiết bị đã có phiếu chưa `approved` | Server từ chối (409) | REQ-81 |

## Instrumentation

Mọi key result đo bằng bảng "Ghi bằng chứng" của [scenarios.md](../../../docs/scenarios.md), đọc khi tác giả chạy từng kịch bản.

| OKR | Bằng chứng | Đọc ở đâu | Ai đọc | REQ đo |
|---|---|---|---|---|
| OKR-1 | Trạng thái của phiếu ở W06 sau mỗi bước, kèm ID phiếu và ảnh màn hình | W06, D02, M02/M08 | Tác giả | REQ-12, REQ-16, REQ-23, REQ-30 |
| OKR-2 | Ảnh kèm người nộp và thời điểm ở chi tiết phiếu | W07, D03 | Tác giả | REQ-38 |
| OKR-3 | Danh sách event của phiếu: đúng một event cho mỗi duyệt hoặc trả lại | W07, D03 (lịch sử) | Tác giả | REQ-31 |
| OKR-4 | Mã trả về 401/403/404 và log của request gọi thẳng API không qua UI | Log API | Tác giả | REQ-05, REQ-13, REQ-29, REQ-39, REQ-44, REQ-45 |

REQ-51 đến REQ-62 và REQ-75 (màn phụ) không gắn OKR; kiểm theo [screens.md](../../../docs/screens.md) khi làm.

## Seams
[ASSUMPTION: bảng dưới do John soạn từ [screens.md](../../../docs/screens.md), chờ tác giả sửa.]

| Hệ thống ngoài | Cái gì đi qua | Ai giữ phía bên kia | Khi không dùng được |
|---|---|---|---|
| Camera Android | Ảnh chụp thật cho M05 | Hệ điều hành Android | Từ chối quyền hoặc lỗi camera: hiện lý do, mở cài đặt hoặc Thử lại (REQ-18) |
| Kho bí mật của hệ điều hành | Token đăng nhập của desktop và mobile; lưu bằng kho bí mật, không ghi vào thư mục cài (screens.md D06, M01) | Windows và Android | Chưa nêu trong tài liệu: không đọc được token thì làm gì |

## Chunky story slice map
Năm story lát cắt theo bài 10, mỗi cái kiểm được trong một buổi, và một mục backlog (Story 6) gom các màn phụ, không tính vào giới hạn 3–5 story. Thứ tự phụ thuộc: Story 1 → 2 → 3 → 4; Story 5 chạy trên cả ba app; Story 6 làm sau và không chặn mức Passable. REQ-47 và REQ-48 (đăng nhập) là tiền đề của mọi story; REQ-44 và REQ-45 làm từ Story 2 và kiểm ở Story 5. REQ-35, REQ-36, REQ-46, REQ-64, REQ-73 và INV-7 dùng chung cho Story 3 và 4, làm từ Story 3. Story 4 có thể bắt đầu sớm nhờ seed P004 đã `submitted`. Thứ tự làm theo cách đi ở mục Context.

- **Story 1 — Thiết bị và QR.** Quản lý tạo thiết bị và tải mã QR; phiếu chưa được tạo. Giao một phần của UJ-1.
- **Story 2 — Giao và nhận phiếu.** Quản lý giao phiếu cho đúng kỹ thuật viên; kỹ thuật viên chỉ thấy phiếu của mình. Quản lý vào W02 ngay sau khi đăng nhập. Giao phần còn lại của UJ-1.
- **Story 3 — Thực hiện và nộp bằng mobile.** Kỹ thuật viên quét QR, bắt đầu, chụp ảnh thật, nộp và xử lý mất mạng. Giao UJ-2 và phần làm bổ sung của UJ-4.
- **Story 4 — Duyệt, trả lại và lịch sử.** Quản lý xem ảnh, duyệt hoặc trả lại; mỗi lần có đúng một event. Giao UJ-3 và phần trả lại của UJ-4.
- **Story 5 — Đồng bộ ba app.** Chạy SC02 đến SC04 và SC06 xuyên web, desktop và mobile trên backend thật, thu bằng chứng cho OKR-1 đến OKR-4. Giao UJ-1 đến UJ-5 từ đầu đến cuối.
- **Story 6 — Màn phụ ngoài các kịch bản SC chính (backlog).** Nhập và xuất (D04), báo cáo (D05), cấu hình (D06) và Đăng xuất ở M02. Không thuộc hành trình hay OKR nào; Sofia có thể cắt nhỏ theo app khi lập kế hoạch.

**Ma trận phủ 100%**

| Story | REQ | REQ đo OKR | INV |
|---|---|---|---|
| Story 1 | REQ-01 đến REQ-06, REQ-47, REQ-48, REQ-71, REQ-77, REQ-78, REQ-79 | — | — |
| Story 2 | REQ-07 đến REQ-11, REQ-13, REQ-49, REQ-50, REQ-68, REQ-70, REQ-72, REQ-80, REQ-81 | REQ-12 (OKR-1) | — |
| Story 3 | REQ-14 đến REQ-29, REQ-63, REQ-64, REQ-67, REQ-69, REQ-73, REQ-76, REQ-82 | — | INV-3, INV-4, INV-7 |
| Story 4 | REQ-30, REQ-32 đến REQ-37, REQ-40, REQ-41, REQ-46, REQ-65, REQ-66 | REQ-31 (OKR-3), REQ-38 (OKR-2), REQ-39 (OKR-4) | INV-5, INV-6 |
| Story 5 | REQ-42 đến REQ-45, REQ-74 | — | INV-1, INV-2 |
| Story 6 | REQ-51 đến REQ-62, REQ-75 | — | — |

## Open questions

| ID | Câu hỏi chưa chốt | Ai chốt | Cần khi nào | REQ bị chặn |
|---|---|---|---|---|
| **OQ-1 — Quá hạn có thành tiêu chí chấm không** | Quản lý mất khả năng phát hiện việc quá hạn, nhưng lần giao này chưa có key result cho nó. W06 đã có bộ lọc "quá hạn". Tác giả chủ động hoãn. REQ-49, REQ-50 và REQ-70 đã phủ phần giao diện theo PDF; chỉ phần key result bị hoãn. | Tác giả | Khi làm lọc quá hạn trên backend, hoặc sau Passable của OKR-1 đến OKR-4 | Không |
| **OQ-2 — Seed dữ liệu demo** | `web/src/mock/data.ts` đặt hạn P001 = +2 ngày và P006 = +9 giờ; bảng seed của PDF đặt T−1 ngày và T−2 ngày, nên theo PDF tech-a hỏi "quá hạn" mới ra P001 và P006. Mock cũng chỉ có 6 thiết bị so với 10 của MVP. Seed nạp thẳng vào DB, không qua lệnh giao (REQ-68), và mỗi thiết bị có tối đa một phiếu chưa `approved`. | Tác giả | Trước khi dựng seed trên backend (Story 2) | Test của REQ-11, REQ-12 |
| **OQ-3 — Mã lỗi so với `ApiErrorKind`** | [screens.md](../../../docs/screens.md) dùng 409, 403, 404; PDF thêm 422 và 413; `ApiErrorKind` của mock chỉ có `network`, `session`, `forbidden`, `credentials`, `duplicate` và `CLAUDE.md` cấm đổi. Mã HTTP đã chốt ở mục Mã lỗi; còn lại: thêm kind mới hay ánh xạ vào kind cũ? | Winston (ADR) | Trước Story 1 | REQ-02, REQ-13, REQ-20, REQ-29, REQ-32, REQ-34, REQ-39, REQ-40, REQ-44, REQ-64, REQ-73, INV-7 |
| **OQ-4 — Chỗ lưu hai loại ghi chú** | Đã chốt: ghi chú của quản lý lúc giao (W05) lưu ở `inspections.note` (ADR 0007); ghi chú của kỹ thuật viên lúc nộp (M07) lưu ở `reason` của event `submitted` (ADR 0009). | Winston (ADR) | Trước Story 2 | REQ-07, REQ-27 |

**Rủi ro**
- Tiến độ: bốn story đầu trên ba app và một backend; Android camera cùng đo sáng bằng C++ và desktop là hai phần nặng nhất. Cách giảm: lát cắt mỏng đi đủ bốn trạng thái trước.
- Backend chưa có. Passable của OKR-1 đến OKR-4 cần backend thật. Cách giảm: tác giả chuẩn bị dựng backend.
- Kết quả chạy trên mock có thể bị ghi nhầm là kết quả live. Cách giảm: chỉ số đối trọng ở mục Context.
