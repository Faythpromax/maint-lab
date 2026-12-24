## MaintenanceLab (Ứng dụng quản lý và bảo trì thiết bị)

Lệnh chạy web:


cd web

npm run dev 

(hoặc npm run dev "--" --host 127.0.0.1 --port 5173)


(để test)
npm run build
npm run preview -- --port 4173

Lệnh chạy backend:

cd server

npm run dev



Cài bmad: 

npx skills add bmad-code-org/BMAD-METHOD/skills/{core-tools,method}#v7.2.1 --skill '*' -a claude-code -y --copy.

/bmad setup



### Cài backend

Cần Node.js 22 (từ 22.12), 24 hoặc 26 trở lên, và PostgreSQL 15 trở lên. API được mô tả ở `docs/api.md`.

```sh
cd server
npm ci
```

#### Database

Mở `psql` bằng tài khoản quản trị (ví dụ `psql -U postgres -h 127.0.0.1`; trên Windows, `psql` nằm ở `C:\Program Files\PostgreSQL\<phiên bản>\bin`), rồi chạy:

```sql
CREATE ROLE maint_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
```

Đặt mật khẩu. Chạy riêng dòng này, đừng dán kèm lệnh khác (dòng dán theo có thể bị nhận làm mật khẩu):

```sql
\password maint_app
```

Rồi tạo database:

```sql
CREATE DATABASE maintenance_lab OWNER maint_app;
CREATE DATABASE maintenance_lab_test OWNER maint_app;
```

`\password` hỏi mật khẩu để không phải viết vào lệnh. `maint_app` phải sở hữu cả hai database (test xóa và tạo lại schema `public`).

#### Cấu hình

Trong `server/`, chép `.env.example` thành `.env` (không commit) rồi điền:

```sh
cp .env.example .env
```

- `DATABASE_URL`, `DATABASE_URL_TEST`: thay `<mat-khau>` bằng mật khẩu của `maint_app`. Ký tự đặc biệt phải mã hóa URL (`%` → `%25`, `?` → `%3F`, `@` → `%40`, `#` → `%23`, `:` → `%3A`, `/` → `%2F`).
- `JWT_SECRET`: chuỗi ngẫu nhiên, ít nhất 16 ký tự.
- `SEED_PASSWORD`: mật khẩu cho ba tài khoản demo.
- Giá trị có `#` phải đặt trong dấu nháy kép (`SEED_PASSWORD="abc#123"`), nếu không phần từ `#` bị bỏ mà không báo.

#### Chạy (trong `server/`)

```sh
npm run migrate   # tạo bảng
npm run seed      # dữ liệu demo
npm run dev       # API ở http://127.0.0.1:3000
```

Bản build: `npm run build` rồi `npm start`. Test: `npm test` (xóa sạch và seed lại `maintenance_lab_test`).

Tài khoản demo: `manager@gmail.com`, `tech-a@gmail.com`, `tech-b@gmail.com`, mật khẩu là `SEED_PASSWORD`. Seed lại không đổi mật khẩu của tài khoản đã có.

Thử đăng nhập khi server đang chạy (PowerShell, cửa sổ khác):

```powershell
Invoke-RestMethod -Method Post http://127.0.0.1:3000/api/auth/login -ContentType application/json -Body '{"email":"manager@gmail.com","password":"<SEED_PASSWORD>"}'
```
