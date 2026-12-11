# 0004 — Ngưỡng ảnh tối: brightness dưới 80 (thang 0–255)

- **Ngày:** 2026-12-11
- **Trạng thái:** đã thay thế bởi [0005](0005-quay-lai-nguong-anh-toi-60.md) (2026-12-11)
- **Nguồn:** yêu cầu của chủ dự án ("Độ sáng dưới 80 là bắt đầu khó nhìn"); `docs/screens.md` mục M06; `docs/scenarios.md` SC02
- **Phạm vi:** đo và cảnh báo ở mobile (M06, độ sáng tính bằng C++/JNI). Web (W07) và desktop (D03) chỉ hiển thị `brightness` và `analysis_version`. Web mock hiện tại chưa xử lý ảnh nên chưa có code nào dùng ngưỡng này.
- **Thay thế:** [0003](0003-nguong-anh-toi.md) (ngưỡng 60)

## Quyết định
Ảnh có `brightness` (độ sáng trung bình, thang 0–255) **dưới 80** là ảnh tối. Đúng 80 trở lên thì không cảnh báo.

Cách xử lý không đổi so với 0003: ảnh tối chỉ hiện cảnh báo "Ảnh khá tối, nên chụp lại" ở M06; kỹ thuật viên tự chọn Chụp lại hoặc Giữ ảnh. Không chặn nộp phiếu và không kết luận thiết bị hỏng.

## Lý do
Độ sáng dưới 80 là bắt đầu khó nhìn, nên ngưỡng 60 của 0003 là quá thấp. Ngưỡng 80 cảnh báo sớm hơn, và vì vậy sẽ có nhiều ảnh bị cảnh báo hơn so với 60.

## Hệ quả
- Ngưỡng là hằng số dùng chung: web/desktop khi hiển thị cảnh báo tối phải dùng cùng giá trị 80, không tự đặt ngưỡng riêng.
- `brightness` đi kèm `analysis_version`. Nếu đổi ngưỡng hoặc cách đo thì cân nhắc đổi `analysis_version` để biết kết quả cũ đo theo bản nào.
- `docs/acceptance.md` không ghi số, chỉ ghi "theo ADR"; con số nằm ở đây.

## Khi nào đổi
Khi có ảnh thật từ camera Android (bài M05/M06) cho thấy 80 làm cảnh báo quá nhiều hoặc quá ít. Khi đổi: thêm ADR mới, ghi `Thay thế 0004` ở đây và đổi trạng thái thành "đã thay thế".

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu quyết định bị bỏ thì đổi trạng thái, không xóa lịch sử.
