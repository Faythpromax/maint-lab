# Kịch bản (Scenarios) – Quản lý thiết bị & bảo trì

## Quy ước chung

- **Người dùng:** `manager`, `tech-a`, `tech-b`
- **Dữ liệu:** thiết bị TB-001, TB-002...; phiếu P001, P002...
- **Màn hình:** W = Web, D = Desktop, M = Mobile (xem `screens.md`)
- **Luồng trạng thái:** `assigned → in_progress → submitted → approved`; trả lại: `submitted → in_progress` (bắt buộc có lý do)
- **Nguyên tắc:** QR chỉ xác định thiết bị, không cấp quyền và không tự đổi trạng thái. Chỉ thao tác rõ ràng + server xác nhận mới đổi trạng thái.

---

## SC01 · Tạo thiết bị và giao phiếu

**Đường đi:** W01 → W02 → W03 → W04 → W05 → W07

| # | Ai | Màn | Việc làm | Kết quả |
|---|----|-----|----------|---------|
| 1 | manager | W01 | Đăng nhập | Vào W02, màn đầu của manager |
| 2 | manager | W03, W04 | Tạo thiết bị TB-001, mở chi tiết, tải QR | Có thiết bị + QR (QR chỉ chứa mã/ID thiết bị). Chưa có phiếu |
| 3 | manager | W05 | Chọn TB-001, tech-a, hạn; bấm lưu | Tạo P001, status `assigned` |
| 4 | manager | W07 | Xem phiếu vừa tạo | Có 1 event "tạo phiếu", actor = manager |

**Kiểm tra:**
- Thiếu kỹ thuật viên hoặc hạn → báo lỗi tại ô nhập, không lưu.
- tech-a thấy P001 ở M02; tech-b không thấy.
- W02 hiện số phiếu theo trạng thái và số phiếu quá hạn; bấm một số thì mở W06 đã lọc.
- Thiết bị đã có phiếu chưa `approved`, người nhận không phải kỹ thuật viên hoặc hạn đã qua → server từ chối giao.

---

## SC02 · Kỹ thuật viên thực hiện và nộp phiếu

**Đường đi:** M01 → M02 → M03 → M04 → M05 → M06 → M07 → M08

| # | Ai | Màn | Việc làm | Kết quả |
|---|----|-----|----------|---------|
| 1 | tech-a | M01, M02 | Đăng nhập, chọn P001 | Chỉ thấy phiếu của mình |
| 2 | tech-a | M03 | Quét QR TB-001 | QR đúng thì sang M04 (không đổi trạng thái) |
| 3 | tech-a | M04 | Bấm **Bắt đầu** | `assigned → in_progress`, có event |
| 4 | tech-a | M05 | Chụp ảnh bằng camera Android thật | Xem lại được ảnh |
| 5 | tech-a | M06 | Xem kết quả độ sáng (C++/JNI) | Ảnh tối → cảnh báo, cho **Chụp lại** hoặc **Giữ ảnh** |
| 6 | tech-a | M07 | Gửi ảnh, nộp phiếu | Upload xong server xác nhận thì mới nộp: `in_progress → submitted` |
| 7 | tech-a | M08 | Xem kết quả | Hiện `submitted`, event đúng người |

**Kiểm tra:**
- QR của thiết bị khác → báo lệch, không gắn vào P001.
- Ảnh tối chỉ là cảnh báo, không kết luận thiết bị hỏng.
- Không dùng ảnh gắn sẵn thay camera thật.
- Ảnh từ 5 MiB trở xuống hợp lệ; ảnh lớn hơn 5 MiB → 413; không phải JPEG hoặc PNG → 422.
- Sau khi nộp, web W07 và desktop D02/D03 thấy cùng ảnh, `analysis_version` và revision; M08 hiện cùng trạng thái và lịch sử (không hiện ảnh, `analysis_version`, revision).
- Server lưu nguyên `brightness` và `analysis_version` do mobile gửi cùng ảnh.

---

## SC03 · Quản lý duyệt và đồng bộ ba app

**Đường đi:** D01 → D02 → D03 → W06 → W07 → M08

| # | Ai | Màn | Việc làm | Kết quả |
|---|----|-----|----------|---------|
| 1 | manager | D01, D02 | Đăng nhập desktop, mở hàng chờ duyệt | Thấy P001 (submitted) |
| 2 | manager | D03 | Xem ảnh, nội dung, lịch sử | Ảnh tải được qua API có đăng nhập |
| 3 | manager | D03 | Bấm **Duyệt** (kèm `expectedRevision`) | `submitted → approved`, đúng 1 event, actor = manager |
| 4 | manager / tech-a | W06, W07, M08 | Làm mới | W06/W07 hiện `approved`, cùng ảnh, cùng lịch sử; M08 hiện `approved` và cùng lịch sử |

**Kiểm tra:**
- Bấm duyệt hai lần (cùng `requestId`) → trả kết quả cũ; dùng `expectedRevision` cũ → 409 "Phiếu đã thay đổi"; cả hai không tạo thêm lần duyệt.

---

## SC04 · Trả lại và làm bổ sung

**Đường đi:** D03 → M08 → M04 → M05 → M07

| # | Ai | Màn | Việc làm | Kết quả |
|---|----|-----|----------|---------|
| 1 | manager | D03 | Bấm **Trả lại** + nhập lý do | `submitted → in_progress`. Lý do rỗng → không cho |
| 2 | tech-a | M08, M04 | Xem lý do bị trả | Thấy lý do |
| 3 | tech-a | M05, M07 | Chụp ít nhất một ảnh mới, tải lên, nộp lại | `in_progress → submitted`; không có ảnh mới thì server từ chối nộp |
| 4 | manager | D03 | Duyệt | `approved` |

**Kiểm tra:**
- Giữ lịch sử và ảnh cũ; không tạo phiếu mới, không xóa event.

---

## SC05 · Mất mạng, hết phiên, thử lại

**Đường đi:** M05 → M07 → M08 → W01 → D01

| # | Tình huống | Kết quả mong đợi |
|---|------------|------------------|
| 1 | Mất mạng lúc gửi ở M07 | **Không** báo "đã nộp"; giữ ảnh/ghi chú; có nút **Thử lại** |
| 2 | Có mạng lại, bấm Thử lại | Gửi được, không trùng ảnh/event |
| 3 | Token hết hạn | Đăng nhập lại rồi gửi tiếp được |
| 4 | Server đã lưu nhưng app không nhận phản hồi | Gửi lại cùng `requestId`, nhận kết quả cũ, không tạo ảnh hay event trùng |
| 5 | Token hết hạn khi đang xem ở web/desktop (W07, D03) | Về W01/D01 để đăng nhập lại; không hiểu là ảnh hỏng |

*Ngoài phạm vi: tự động đồng bộ offline chạy nền.*

---

## SC06 · Sai quyền và QR sai

**Đường đi:** M03 → M04 → W07 → D03

| # | Tình huống | Kết quả mong đợi |
|---|------------|------------------|
| 1 | tech-b nhập thẳng ID của P001 | Server trả 404; không thấy ảnh/lịch sử |
| 2 | tech-a đang làm P001 (TB-001) nhưng quét QR TB-002 | Báo lệch thiết bị; không tự start/submit |
| 3 | Technician gọi lệnh duyệt, hoặc gửi role khác trong body | Server bỏ qua role trong body, dùng role của phiên; lệnh duyệt vẫn bị từ chối (403) |
| 4 | Chưa đăng nhập mà gọi API | Server trả 401 |
| 5 | Manager gọi Bắt đầu, tải ảnh hoặc nộp; technician giao phiếu hoặc sửa thiết bị | Server từ chối (403) |
| 6 | tech-b tải trực tiếp nội dung ảnh của P001 | Server từ chối (404) |
| 7 | Gọi Bắt đầu khi phiếu đã `in_progress`, hoặc nộp khi còn `assigned` | Server từ chối (409), không ghi event |
| 8 | tech-a đăng nhập app desktop (D01), hoặc manager đăng nhập app mobile (M01) | App từ chối vào, không giữ token |

*Ẩn nút trên giao diện chưa phải bảo mật; server phải tự kiểm tra.*

---

## Ngoài phạm vi vòng đầu

- **SC07 – Chatbot/MCP:** làm sau khi ba app chạy xuyên suốt.
- Offline sync nền, thanh toán, multi-tenant, kho linh kiện.

---

## Ghi bằng chứng cho mỗi kịch bản

| Mục | Nội dung cần ghi |
|-----|------------------|
| User | manager / tech-a / tech-b |
| Dữ liệu đầu vào | Thiết bị, phiếu, ảnh |
| Screen ID | Các màn đã đi qua |
| Trạng thái | Trước → sau |
| Response / event | Kết quả API, event, actor, thời điểm |
| Bằng chứng | Ảnh chụp, log, video (đã che dữ liệu nhạy cảm) |

Thành công trên một ảnh prototype chưa chứng minh dữ liệu đã được lưu.
