- source_plan: `_bmad-output/plan-mlb-15-sub-issue-b-assets-inspections.md`
  summary: Cập nhật mô tả `server/` trong `AGENTS.md` (thiết bị, phiếu, kỹ thuật viên, migration 002).
  evidence: Câu mở đầu còn ghi `server/` mới có health, login, `/api/me`; file được nạp làm chỉ dẫn nên phiên sau đọc sai.

- source_plan: `_bmad-output/plan-mlb-15-sub-issue-b-start-photos.md`
  summary: Giới hạn 20 ảnh tính cả đời phiếu, nên phiếu đủ 20 ảnh bị trả lại sẽ không tải thêm ảnh và không nộp lại được.
  evidence: Đếm toàn bộ `photos` của phiếu trong `server/src/routes/inspections.ts`; không có route xóa ảnh; REQ-21 đòi ảnh mới sau khi trả lại. Cần chốt khi làm lượt 2 (ADR mới nếu đổi cách đếm).

- source_plan: `_bmad-output/plan-mlb-15-submit-approve-reject.md`
  summary: Cập nhật mô tả `server/` trong `AGENTS.md` để có submit, approve, reject.
  evidence: Câu mở đầu còn ghi phiếu chỉ xem, tạo, bắt đầu; file được nạp làm chỉ dẫn nên phiên sau đọc sai.

- source_plan: `_bmad-output/plan-mlb-15-limit-patch-assets-docs.md`
  summary: Đăng nhập với email chứa NUL trả 500 thay vì 422.
  evidence: `loginBody` trong `server/src/routes/auth.ts` không chặn NUL (mức medium, đọc code, chưa chạy thử).

- source_plan: `_bmad-output/plan-mlb-15-limit-patch-assets-docs.md`
  summary: Chạy thử README trên PostgreSQL trống.
  evidence: Các lệnh SQL và cài đặt mới chỉ đọc soát (medium, chưa xác minh); chạy lần lượt là chốt được.

- source_plan: `_bmad-output/plan-mlb-15-limit-patch-assets-docs.md`
  summary: Cập nhật `AGENTS.md` cho `PATCH`, trần danh sách và `docs/api.md`.
  evidence: File chỉ dẫn agent còn mô tả `server/` cũ.

- source_plan: none
  summary: Giới hạn số lần đăng nhập sai ở server, rồi `tailscale serve 3000` (không Funnel), thử `/api/health` từ Android qua 4G và ghi cách làm vào README.
  evidence: Nửa sau của issue #19, chủ dự án chọn tách khỏi plan nối web (25/12); phải xong trước khi mở server ra ngoài máy.
