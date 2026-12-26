# Sửa tồn đọng web sau restyle — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sửa modal W03 và nút bị mờ ở W06, cho W04 đếm đúng số phiếu của thiết bị, và kiểm những gì restyle mới chỉ giả lập.

**Architecture:** Modal W03 dùng `<dialog>` gốc của trình duyệt. `GET /api/inspections` thêm tham số `assetId` để lọc trước khi cắt 500 dòng. Phần kiểm chạy bằng script tạm ngoài repo, không đổi code.

**Tech Stack:** React 19, TypeScript, Express 5, zod, PostgreSQL, vitest, supertest, playwright-core (chỉ trong thư mục tạm).

**Spec:** `docs/screens.md` (W03, W04, W06); `docs/api.md`; `docs/decisions/0010-tran-danh-sach.md`; `docs/decisions/0011-web-goi-api-va-anh-xa-loi.md`.

## Global Constraints

- Không thêm thư viện vào `web/` hay `server/`.
- Không commit, không push khi chủ dự án chưa yêu cầu. Không ghi dòng "written by Claude" hay tương tự.
- Branch: từ `dev` nếu PR restyle đã merge, nếu chưa thì từ `feature/web-giao-dien-theo-design`.
- Giữ chữ nút và nhãn truy cập đang có; `role="alert"` ở banner lỗi; UI tiếng Việt.
- Quyền kiểm ở server: kỹ thuật viên chỉ thấy phiếu của mình, kể cả khi truyền `assetId` của thiết bị khác.
- `npm test` trong `server/` xóa và tạo lại database `_test`: sao lưu trước, khôi phục sau. Không đụng database chính và server đang chạy ở `:3000`, `:5173`.
- Sau mỗi task: `npm test`, `npm run build`, `npm run lint` trong `web/`; task đụng server thêm `npm test`, `npm run build` trong `server/`.

## Review Focus

- Esc bấm hai lần khi đang lưu: modal vẫn mở, dữ liệu còn (Task 1).
- Đóng modal bằng Esc, "Hủy bỏ", "Đóng" hoặc sau khi lưu: focus về nút đã mở (Task 1).
- `/devices/abc` (id không phải UUID): vẫn báo "Thiết bị không tồn tại.", không phải lỗi dữ liệu 422 (Task 2).
- Kỹ thuật viên gọi `?assetId=` của phiếu người khác: nhận mảng rỗng (Task 2).
- Server cũ chưa khởi động lại bỏ qua `assetId`: W04 không được hiện phiếu của thiết bị khác (Task 2).

---

### Task 1: Modal W03 và hàng tiêu đề W06

**Files:**
- Modify: `web/src/pages/Devices.tsx` (`DeviceForm`), `web/src/pages/TicketList.tsx` (hàng tiêu đề), `web/src/App.css` (`.overlay`, `.card.modal`, `.stat-head.dim`)

**Interfaces:** `DeviceForm` giữ nguyên props `{ device, onClose, onSaved, onExpire }`.

- [ ] **Step 1: Viết script kiểm** trong thư mục tạm, chạy trên web và API trỏ database test. Các assert:

```js
await open.click()                       // "Thêm thiết bị"
await expect(focused).toHaveId('d-code') // sửa thiết bị: 'd-name'
for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
assert(await page.evaluate(() => !!document.activeElement.closest('dialog') || document.activeElement === document.body))
await page.keyboard.press('Escape')
assert(await page.locator('dialog').count() === 0)
assert(await open.evaluate((b) => b === document.activeElement))
// đang lưu (giữ request POST /api/assets lại): Escape hai lần → dialog vẫn còn, ô tên còn chữ
```

Lặp lại assert focus trở về nút mở cho ba đường đóng còn lại: "Hủy bỏ", "Đóng", và lưu thành công.

`expect` ở đây là kiểm tương đương bằng `document.activeElement.id`; `playwright-core` không kèm `expect`.

- [ ] **Step 2:** Chạy script → FAIL ở assert focus đầu tiên.
- [ ] **Step 3: Đổi `DeviceForm` sang `<dialog>`.** `useLayoutEffect` gọi `showModal()`, focus ô đầu tiên không `disabled`, cleanup gọi `close()` (phải là layout effect để `close()` chạy khi node còn trong DOM, nhờ đó trình duyệt trả focus). `onKeyDown`: phím `Escape` thì `preventDefault()` rồi gọi `onClose()` nếu không đang lưu (chặn ở `keydown` vì Chrome chỉ cho hủy sự kiện `cancel` một lần). `<dialog aria-labelledby>` trỏ tới `h2`. CSS: `::backdrop` thay nền của `.overlay`, giữ kích thước và cuộn như cũ; xóa `.overlay` nếu không còn dùng.
- [ ] **Step 4: W06.** Bỏ `dim` khỏi cả hàng; chỉ làm mờ khối chữ bên trái (`.stat-head > .dim`), nút "Tạo & Giao phiếu" không mờ. Các màn khác dùng `.stat-head.dim` giữ nguyên.
- [ ] **Step 5:** Script → PASS. Chụp modal (thêm, sửa, lỗi, đang lưu) và W06 khi lỗi ở 1440px, so với ảnh trước khi sửa. Ba lệnh kiểm web pass.

---

### Task 2: Đếm đúng phiếu của một thiết bị ở W04

**Files:**
- Modify: `server/src/routes/inspections.ts`, `server/tests/lists.test.ts`, `web/src/api.ts`, `web/src/api.test.ts`, `web/src/pages/DeviceDetail.tsx` (`loadDevice`), `docs/api.md` (mục "Danh sách" và `GET /api/inspections`)
- Create: `docs/decisions/0013-loc-phieu-theo-thiet-bi.md`

**Interfaces — Produces:**
- `GET /api/inspections?assetId=<uuid>`; sai định dạng hoặc lặp tham số → 422 `invalid_input`.
- `listInspections(assetId?: string): Promise<Inspection[]>`

- [ ] **Step 1: Viết test server** trong `describe("trần 500 dòng")` (import thêm `assetId` từ `./db.js`):

```ts
it("assetId lọc trước khi cắt: P005 nằm ngoài 500 dòng đầu vẫn trả về", async () => {
  const list = await get(`/api/inspections?assetId=${await assetId("TB-005")}`, as.manager);
  expect(list.map((x) => x.code)).toEqual(["P005"]);
});
it("assetId không mở quyền của technician", async () => {
  expect(await get(`/api/inspections?assetId=${await assetId("TB-002")}`, as.techB)).toEqual([]);
});
it.each(["abc", "", "a&assetId=b"])("assetId sai '%s' → 422", async (v) => {
  const r = await request(app).get(`/api/inspections?assetId=${v}`).set(as.manager);
  expect([r.status, r.body.code]).toEqual([422, "invalid_input"]);
});
```

- [ ] **Step 2:** `npm test` trong `server/` → các test mới FAIL (nhận 500 dòng, hoặc 200 thay vì 422).
- [ ] **Step 3:** Thêm `const listQuery = z.object({ assetId: z.uuid().optional() })`, đọc bằng `parseBody(listQuery, req.query)`. Điều kiện SQL: `($1 OR i.assigned_to = $2) AND ($3::uuid IS NULL OR i.asset_id = $3)` — giữ ngoặc quanh điều kiện quyền. `npm test` → PASS.
- [ ] **Step 4: Viết test web** trong `api.test.ts`:

```ts
it('listInspections lọc theo thiết bị', async () => {
  fetchMock.mockImplementation(async () => json(200, []))
  await listInspections()
  await listInspections('a b')
  expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/inspections', '/api/inspections?assetId=a%20b'])
})
```

- [ ] **Step 5:** `npm test` trong `web/` → FAIL. Viết `listInspections(assetId?)` → PASS. Lưu ý `useLoad(listInspections, …)` ở `Overview.tsx` gọi hàm không tham số nên giữ nguyên được.
- [ ] **Step 6: `loadDevice`** tải `listAssets()` trước; chỉ gọi `listInspections(asset.id)` khi tìm thấy thiết bị. Giữ `.filter((t) => t.asset.id === id)` phòng server cũ.
- [ ] **Step 7:** Cập nhật `docs/api.md`. ADR 0013 (bổ sung 0010, không sửa 0010; mẫu như 0012): quyết định thêm `assetId`; phương án khác: phân trang đầy đủ, hoặc chỉ hiện "500+" ở web; hệ quả: một thiết bị trên 500 phiếu vẫn bị cắt, số đếm ở W02 và W06 vẫn chỉ là tối thiểu.
- [ ] **Step 8:** Năm lệnh kiểm pass. Mở W04 của TB-001, TB-007 (chưa có phiếu) và `/devices/abc`.

---

### Task 3: Kiểm bằng server thật, `vite preview`, trình duyệt khác, QR

Không sửa code. Lỗi tìm được thì báo, không tự sửa.

**Files:** Modify `docs/handoff.md`. Script và ảnh ở thư mục tạm.

- [ ] **Step 1: Trạng thái thật, không dùng `page.route`** (database test, API và web riêng ở cổng khác):

| Trạng thái | Cách tạo |
|---|---|
| Lỗi API | tắt tiến trình API, rồi bật lại và bấm "Thử lại" |
| Đang tải | giữ `LOCK TABLE users IN ACCESS EXCLUSIVE MODE` trong một transaction `psql`, chụp, rồi `ROLLBACK` |
| Quá 15 giây | giữ khóa trên 15 giây → màn báo lỗi mạng |
| Rỗng | `DELETE`/`TRUNCATE` phiếu rồi thiết bị trong database test (đã sao lưu) |
| Hết phiên | token đã ký với `exp` quá khứ |

Chụp W01–W07 cho từng trạng thái màn đó có, so với `design/screens/`.

- [ ] **Step 2: `vite preview`.** `npm run build` rồi `vite preview` với proxy trỏ API test. Chạy đăng nhập hai vai trò, mở W01–W07, nạp lại trang ở `/tickets/<id>`; không có lỗi console ngoài lỗi HTTP cố ý.
- [ ] **Step 3: Firefox và WebKit.** Đặt `PLAYWRIGHT_BROWSERS_PATH` vào thư mục tạm (mặc định sẽ tải vào `%LOCALAPPDATA%\ms-playwright`), rồi `npx playwright-core install firefox webkit` (tải vài trăm MB). Chạy lại Step 2 và script modal của Task 1 trên cả hai. Ghi rõ: đây là bản Playwright, không phải Safari thật; máy không có Chrome.
- [ ] **Step 4: QR.** Cài `jsqr` và `pngjs` trong thư mục tạm, tải QR ở W04 và giải mã: kết quả đúng bằng mã thiết bị.
- [ ] **Step 5:** Cập nhật `docs/handoff.md`: đã kiểm gì, còn gì chưa. **Quét QR bằng điện thoại là việc của người:** mở W04, quét bằng camera, kết quả phải là đúng mã thiết bị. Chưa làm thì ghi "chưa quét".
