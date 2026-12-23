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



### Cài backend:

### runtime: express, pg, zod, upload (multer), hash (argon2), jwt (jsonwebtoken), dotenv

npm install express pg zod multer argon2 jsonwebtoken dotenv

### dev: TypeScript, chạy dev, test

npm install -D typescript tsx vitest supertest

### kiểu cho TypeScript

npm install -D @types/node @types/express @types/pg

npm install -D @types/multer @types/jsonwebtoken