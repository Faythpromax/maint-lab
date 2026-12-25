## MaintenanceLab (Ứng dụng quản lý và bảo trì thiết bị)

Gồm `web/` (gọi API thật, cần `server/` đang chạy) và `server/` (API Express + PostgreSQL, mô tả ở `docs/api.md`).

Cần Node.js 22 (từ 22.12), 24 hoặc 26 trở lên, và PostgreSQL 15 trở lên.

### Web

Chạy server trước (xem các mục Backend bên dưới). Vite chuyển tiếp `/api` sang `http://127.0.0.1:3000`, cả với `dev` lẫn `preview`; phục vụ `dist/` bằng máy chủ khác thì phải tự chuyển tiếp `/api`. Đăng nhập bằng tài khoản demo của server.

```sh
cd web
npm ci                # lần đầu
npm run dev           # hoặc: npm run dev "--" --host 127.0.0.1 --port 5173
```

Kiểm tra và xem bản build:

```sh
npm test
npm run lint
npm run build
npm run preview -- --port 4173
```

### Backend: cài lần đầu

```sh
cd server
npm ci
```

#### 1. Database

Mở `psql` bằng tài khoản quản trị (ví dụ `psql -U postgres -h 127.0.0.1`; trên Windows, `psql` nằm ở `C:\Program Files\PostgreSQL\<phiên bản>\bin`), rồi chạy:

```sql
CREATE ROLE maint_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
```

Đặt mật khẩu. Chạy riêng dòng này, đừng dán kèm lệnh khác (dòng dán theo có thể bị nhận làm mật khẩu):

```sql
\password maint_app
```

Rồi tạo database (`maint_app` phải sở hữu cả hai, vì test xóa và tạo lại schema `public`):

```sql
CREATE DATABASE maintenance_lab OWNER maint_app;
CREATE DATABASE maintenance_lab_test OWNER maint_app;
```

#### 2. Cấu hình

Trong `server/`, chép file mẫu thành `.env` (không commit) rồi điền:

```sh
cp .env.example .env
```

- `DATABASE_URL`, `DATABASE_URL_TEST`: thay `<mat-khau>` bằng mật khẩu của `maint_app`. Ký tự đặc biệt phải mã hóa URL (`%` → `%25`, `?` → `%3F`, `@` → `%40`, `#` → `%23`, `:` → `%3A`, `/` → `%2F`).
- `JWT_SECRET`: chuỗi ngẫu nhiên, ít nhất 16 ký tự.
- `SEED_PASSWORD`: mật khẩu cho ba tài khoản demo.
- Giá trị có `#` phải đặt trong dấu nháy kép (`SEED_PASSWORD="abc#123"`), nếu không phần từ `#` bị bỏ mà không báo.

#### 3. Tạo bảng và dữ liệu demo

```sh
npm run migrate       # tạo bảng; chạy lại sau mỗi lần kéo code có migration mới
npm run seed          # dữ liệu demo; chạy lại không nhân đôi
```

### Backend: chạy hằng ngày (trong `server/`)

```sh
npm run dev           # API ở http://127.0.0.1:3000
```

Bản build:

```sh
npm run build
npm start
```

Tài khoản demo: `manager@gmail.com`, `tech-a@gmail.com`, `tech-b@gmail.com`, mật khẩu là `SEED_PASSWORD`. Seed lại không đổi mật khẩu của tài khoản đã có.

Thử khi server đang chạy (PowerShell, cửa sổ khác):

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/health
Invoke-RestMethod -Method Post http://127.0.0.1:3000/api/auth/login -ContentType application/json -Body '{"email":"manager@gmail.com","password":"<SEED_PASSWORD>"}'
```

Ảnh tải lên nằm ở `server/uploads/` (đổi bằng `UPLOAD_DIR`). Sao lưu phải gồm cả database và thư mục này.

Đăng nhập sai 5 lần trong 15 phút cho cùng một email thì API trả 429, kể cả khi nhập đúng, cho tới hết 15 phút (tính từ lần sai đầu). Số đếm nằm trong bộ nhớ, nên khởi động lại server là xóa.

### Test backend (trong `server/`)

```sh
npm test                          # tự xóa, migrate, seed lại maintenance_lab_test
npm test -- tests/start.test.ts   # chạy một file
```

Chạy server trên database test để thử tay mà không đụng dữ liệu thật (PowerShell, tắt server đang giữ cổng 3000 trước):

```powershell
$env:NODE_ENV = "test"
npm run migrate
npm run seed
npm run dev
```

Tắt server xong thì chạy `Remove-Item Env:NODE_ENV`.

### Cài BMad

```sh
npx skills add bmad-code-org/BMAD-METHOD/skills/{core-tools,method}#v7.2.1 --skill '*' -a claude-code -y --copy
```

Rồi trong Claude Code gõ `/bmad setup`.
