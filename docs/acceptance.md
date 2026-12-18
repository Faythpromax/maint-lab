1. Quản lý giao việc
- Quản lý tạo được thiết bị và tải được mã QR
- Quản lý giao được phiếu cho kỹ thuật viên; thiếu người nhận hoặc hạn thì báo lỗi, không lưu
- Server từ chối giao khi người nhận không phải kỹ thuật viên, thiết bị đã có phiếu chưa approved, hoặc hạn đã qua
- W02 (màn đầu của quản lý): hiện số phiếu theo từng trạng thái và số phiếu quá hạn, lấy từ API danh sách phiếu; bấm một con số thì mở W06 đã lọc
- Phiếu mới có trạng thái assigned và có 1 event ghi đúng người tạo

2. Kỹ thuật viên làm việc
- Kỹ thuật viên được giao thấy phiếu của mình trên điện thoại
- Quét QR đúng thiết bị thì đi tiếp; QR sai thì báo lệch, không gắn vào phiếu
- Chụp được ảnh thật bằng camera Android thật (không dùng ảnh gắn sẵn)
- Gửi ảnh và nộp phiếu thành công thì phiếu thành submitted
- Chưa có ảnh hợp lệ thì không nộp được phiếu; sau khi bị trả lại phải có ít nhất một ảnh mới mới nộp lại được
- Ảnh từ 5 MiB trở xuống, JPEG hoặc PNG mới hợp lệ; ảnh lớn hơn 5 MiB hoặc sai định dạng bị server từ chối
- Mất mạng khi gửi thì không báo "đã nộp", giữ ảnh và có nút Thử lại

3. Quản lý duyệt
- Desktop hiện phiếu submitted, xem được ảnh
- Duyệt thì phiếu thành approved, chỉ có 1 event dù bấm hai lần
- Trả lại bắt buộc có lý do; kỹ thuật viên thấy lý do và nộp lại được

4. Ba app cùng dữ liệu
- Cùng một phiếu, web và desktop hiện cùng trạng thái, cùng ảnh, cùng analysis_version và revision, cùng lịch sử
- Mobile (M08) hiện cùng trạng thái, cùng lịch sử và lý do trả lại; không hiện ảnh, analysis_version, revision

5. Quyền và bảo mật
- Kỹ thuật viên khác không xem được phiếu và ảnh của người kia (kể cả đoán đúng ID)
- Kỹ thuật viên gọi lệnh duyệt hoặc trả lại thì server từ chối
- Gửi role trong body thì server bỏ qua, chỉ dùng role của phiên đăng nhập
- Chưa đăng nhập thì không xem được gì
- Tải nội dung ảnh của phiếu không thuộc quyền thì server từ chối (kể cả đoán đúng ID ảnh)
- Kỹ thuật viên không giao phiếu hoặc sửa thiết bị được; quản lý không Bắt đầu, tải ảnh hay nộp phiếu được
- Kỹ thuật viên đăng nhập app desktop thì bị từ chối; quản lý đăng nhập app mobile thì bị từ chối; web đưa quản lý tới W02, kỹ thuật viên tới W06
- Mã lỗi khi từ chối: 401 chưa đăng nhập, token hết hạn hoặc sai mật khẩu; 403 sai vai trò; 404 phiếu hoặc ảnh không thuộc quyền; 409 sai trạng thái, revision lệch, mã thiết bị trùng, thiết bị đã có phiếu chưa approved; 413 ảnh trên 5 MiB; 422 dữ liệu sai (thiếu ảnh khi nộp, ảnh không phải JPEG hoặc PNG, lý do trả lại trống, giao phiếu sai người nhận hoặc hạn)

6. Điều kiện khác
- Quét QR không tự đổi trạng thái; chỉ bấm "Bắt đầu" mới chuyển sang in_progress
- Ảnh tối chỉ cảnh báo để chụp lại, không kết luận thiết bị hỏng
- Bị trả lại thì giữ lịch sử cũ, không tạo phiếu mới
- Bắt đầu hoặc nộp khi phiếu sai trạng thái nguồn thì server từ chối (409), không ghi event
- Mỗi lệnh Bắt đầu, Nộp, Duyệt, Trả lại mang expectedRevision và requestId: cùng requestId thì trả kết quả cũ; revision cũ với requestId mới thì 409; không ghi thêm event
- revision tăng mỗi khi phiếu đổi trạng thái hoặc nhận thêm ảnh
- Mọi mốc thời gian tính theo UTC: hạn, quá hạn, ngày tạo phiếu, khoảng ngày báo cáo (gồm cả ngày kết thúc)
- Mỗi thiết bị chỉ có một phiếu chưa approved; quét QR ở M02 khi chưa chọn phiếu thì app tìm phiếu mở của thiết bị đó
- brightness do app mobile đo; server lưu nguyên cùng analysis_version và không chặn ảnh vì brightness thấp

- Một phiếu nộp tối đa mấy ảnh: mỗi lần nộp 1 ảnh. Phiếu bị trả lại thì chụp thêm, D03 hiển thị tất cả ảnh của phiếu, ảnh mới nhất ở trước.
- Ghi chú của kỹ thuật viên lưu ở đâu: lưu kèm lần nộp phiếu. Quản lý xem ở D03 và W07, kỹ thuật viên được giao xem ở M08.
- Ngưỡng ảnh tối: tạm chọn dưới 60 (trên thang 0–255).
- Kỹ thuật viên đăng xuất Android: thêm một nút "Đăng xuất" nhỏ ở M02.
- Phiếu in_progress vào M04 bằng đường nào: vẫn chọn phiếu ở M02 rồi quét QR như thường. Riêng phiếu bị trả lại thì đi từ M08 vào M04.
- App biết phiếu bị trả lại bằng cách nào: phiếu đang in_progress, đã bị trả lại và chưa nộp lại thì app hiện banner kèm lý do của lần trả lại gần nhất. Không cần cờ riêng.
- Khoảng ngày báo cáo D05: lọc theo ngày tạo phiếu.
- Nhập CSV cho nhập một phần khi còn dòng lỗi không: còn dòng lỗi thì không nhập gì cả. Dung lượng tối đa file để tạm là 5 MB.
- Đổi địa chỉ API (D06): Bắt đăng nhập lại, vì token cũ là của máy chủ cũ.
- W03: vòng đầu (mock) chỉ tạo, chưa cho sửa thiết bị; khi có backend thật thì cho sửa cơ bản
- Hết phiên giữa lúc đang gửi ảnh: đăng nhập lại rồi gửi tiếp, không mất ảnh
- Hết phiên ở web hoặc desktop: về màn đăng nhập, không coi là ảnh hỏng

7. Thứ chưa rõ, ngoài phạm vi
- Chatbot/MCP: làm sau cùng, khi ba app chạy xuyên suốt
- Offline sync nền: để khi bắt đầu làm desktop và mobile
- Thanh toán: để sau
- Multi-tenant và kho linh kiện: không làm
- Cách lưu ảnh và token an toàn

8. Màn phụ, ngoài các kịch bản SC chính nhưng vẫn sẽ thêm vào (không tính vào bốn việc cần chứng minh)
- D04: xem trước kèm lỗi từng dòng; còn dòng lỗi thì không nhập gì; file quá 5 MB thì từ chối; chỉ đọc file như dữ liệu
- D05: báo cáo theo trạng thái trong khoảng ngày (theo ngày tạo phiếu), có thể chọn thêm một trạng thái; khoảng ngày sai thì báo tại ô; xuất CSV hoặc JSON
- D06: địa chỉ API sai định dạng thì giữ cấu hình cũ; đổi địa chỉ thì phải đăng nhập lại; Đăng xuất về D01
- M02: có nút Đăng xuất

9. Bằng chứng
- Mỗi tiêu chí có bằng chứng: ID phiếu, ảnh màn hình, log (xem bảng "Ghi bằng chứng" trong scenarios.md)
- Kết quả chạy trên mock không được ghi là kết quả live