# 0003 — Ngưỡng ảnh tối: brightness dưới 60 (thang 0–255)

- **Ngày:** 2026-12-11
- **Trạng thái:** đã thay thế bởi [0004](0004-nguong-anh-toi-80.md) (2026-12-11)
- **Nguồn:** `docs/acceptance.md` ("Ngưỡng ảnh tối: tạm chọn dưới 60 (trên thang 0–255)"); `docs/screens.md` mục M06; `docs/scenarios.md` SC02
- **Phạm vi:** đo và cảnh báo ở mobile (M06, độ sáng tính bằng C++/JNI). Web (W07) và desktop (D03) chỉ hiển thị `brightness` và `analysis_version`. Web mock hiện tại chưa xử lý ảnh nên chưa có code áp dụng.

## Quyết định
Ảnh có `brightness` (độ sáng trung bình, thang 0–255) **dưới 60** là ảnh tối. Đúng 60 trở lên thì không cảnh báo.

Ảnh tối chỉ hiện cảnh báo "Ảnh khá tối, nên chụp lại" ở M06; kỹ thuật viên tự chọn Chụp lại hoặc Giữ ảnh. Không chặn nộp phiếu và không kết luận thiết bị hỏng.

## Lý do
`docs/acceptance.md` ghi đây là giá trị "tạm chọn". Chưa có ảnh thật từ camera Android để đối chiếu, nên chưa hiệu chỉnh được.

## Hệ quả
- Ngưỡng là hằng số dùng chung: web/desktop khi hiển thị cảnh báo tối phải dùng cùng giá trị 60, không tự đặt ngưỡng riêng.
- `brightness` đi kèm `analysis_version`. Nếu đổi ngưỡng hoặc cách đo thì cân nhắc đổi `analysis_version` để biết kết quả cũ đo theo bản nào.

## Khi nào đổi
Khi có ảnh thật từ camera Android (bài M05/M06) cho thấy 60 làm cảnh báo quá nhiều hoặc quá ít. Khi đổi: thêm ADR mới, ghi `Thay thế 0003` ở đây và đổi trạng thái thành "đã thay thế".

## Cách sửa/xóa
Sửa trực tiếp file này kèm ngày sửa; nếu quyết định bị bỏ thì đổi trạng thái, không xóa lịch sử.
