---
name: prepare-pr
description: Chuẩn bị mô tả PR từ nhánh hiện tại. Dùng khi user nói "chuẩn bị PR", "viết PR summary", "prepare PR". Không dùng để push, merge hay tạo PR.
---

# prepare-pr

## Khi dùng / không dùng
- Dùng: user muốn tóm tắt thay đổi của nhánh để mở PR.
- Không dùng: yêu cầu sửa code, review sâu, hoặc không có thay đổi nào.

## Đầu vào
Nhánh hiện tại và issue liên quan (nếu có `Closes #n`).

## Các bước
1. `git status` và `git diff --stat`; dừng và báo nếu không có thay đổi.
2. Đọc `git diff` của các file đã đổi, kiểm file ngoài phạm vi và dependency mới.
3. Chạy `cd web && npm run build` và `npm run lint`; ghi kết quả thật.
4. Điền mẫu PR từ `references/pr-template.md`.

## Đầu ra
PR summary theo mẫu, kèm kết quả build/lint. Báo rõ bước nào lỗi hoặc chưa chạy.

## Giới hạn
Không tự `git push`, không tạo hay merge PR, không publish. Chỉ in nội dung để user tự dán vào PR.
