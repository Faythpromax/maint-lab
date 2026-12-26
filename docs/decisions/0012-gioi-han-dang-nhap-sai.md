# 0012 — Giới hạn đăng nhập sai: đếm theo email, trong bộ nhớ

- **Ngày:** 2026-12-27 (ghi lại quyết định đã làm ngày 2026-12-25, commit `51c7746`)
- **Trạng thái:** đang áp dụng
- **Nguồn:** `server/src/routes/auth.ts`; `server/tests/auth.test.ts`; `docs/api.md`
- **Phạm vi:** `server/`
- **Thay thế:** không có. Bổ sung cho [0006](0006-backend-express-postgres.md).

## Quyết định
Mỗi email (không phân biệt hoa thường) được sai 5 lần trong 15 phút, tính từ lần sai đầu. Sau đó mọi lần thử, kể cả đúng mật khẩu, nhận 429 `too_many_attempts` cho tới hết khung 15 phút. Đăng nhập đúng thì xóa số đếm. Lượt được tính trước khi kiểm mật khẩu để các request song song không lọt. Email không tồn tại cũng bị đếm như email thật. Số đếm nằm trong bộ nhớ của tiến trình.

## Lý do
- Chặn dò mật khẩu mà không thêm thư viện hay bảng mới.
- Lab chạy một tiến trình API, nên bộ nhớ là đủ.

## Phương án khác
Nêu lúc ghi ADR, không có ghi chép là đã cân nhắc lúc làm.
- **Đếm theo IP:** server chỉ nghe `127.0.0.1` và đứng sau proxy, nên nếu không cấu hình tin header của proxy thì mọi người chung một IP.
- **Lưu vào PostgreSQL:** giữ được số đếm qua lần khởi động lại và nhiều tiến trình, đổi lại thêm migration và ghi DB mỗi lần đăng nhập.

## Hệ quả
- Ai biết email của người khác có thể cố ý khóa tạm tài khoản đó.
- Khởi động lại server thì mất số đếm.
- Dò một mật khẩu trên nhiều email không bị chặn.

## Khi nào đổi
Khi API ra ngoài máy lab và tailnet, chạy nhiều tiến trình, hoặc việc bị khóa tạm gây phiền thật. Khi đổi: thêm ADR mới.
