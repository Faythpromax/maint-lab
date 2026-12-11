# 0005 — Quay lại ngưỡng ảnh tối: brightness dưới 60 (thang 0–255)

- **Ngày:** 2026-12-11
- **Trạng thái:** đang áp dụng
- **Nguồn:** yêu cầu của chủ dự án ("ngưỡng 80 chỉ là test"); `docs/screens.md` mục M06; `docs/scenarios.md` SC02
- **Phạm vi:** đo và cảnh báo ở mobile (M06, độ sáng tính bằng C++/JNI). Web (W07) và desktop (D03) chỉ hiển thị `brightness` và `analysis_version`. Web mock hiện tại chưa xử lý ảnh nên chưa có code nào dùng ngưỡng này.
- **Thay thế:** [0004](0004-nguong-anh-toi-80.md) (ngưỡng 80); đưa ngưỡng về giá trị của [0003](0003-nguong-anh-toi.md)

## Quyết định
Ảnh có `brightness` (độ sáng trung bình, thang 0–255) **dưới 60** là ảnh tối. Đúng 60 trở lên thì không cảnh báo.

Cách xử lý không đổi: ảnh tối chỉ hiện cảnh báo "Ảnh khá tối, nên chụp lại" ở M06; kỹ thuật viên tự chọn Chụp lại hoặc Giữ ảnh. Không chặn nộp phiếu và không kết luận thiết bị hỏng.

## Lý do
Ngưỡng 80 ở 0004 chỉ là giá trị thử nghiệm, không phải quyết định chính thức, nên quay lại 60.

## Hệ quả
- Ngưỡng là hằng số dùng chung: web/desktop khi hiển thị cảnh báo tối phải dùng cùng giá trị 60, không tự đặt ngưỡng riêng.
- `brightness` đi kèm `analysis_version`. Nếu đổi ngưỡng hoặc cách đo thì cân nhắc đổi `analysis_version` để biết kết quả cũ đo theo bản nào.
- `docs/acceptance.md` ghi lại giá trị 60 và trỏ tới ADR này.

## Khi nào đổi
Khi có ảnh thật từ camera Android (bài M05/M06) cho thấy 60 làm cảnh báo quá nhiều hoặc quá ít. Khi đổi: thêm ADR mới, ghi `Thay thế 0005` ở đây và đổi trạng thái thành "đã thay thế".

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu quyết định bị bỏ thì đổi trạng thái, không xóa lịch sử.
