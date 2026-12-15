// Dữ liệu mock trong bộ nhớ (mất khi tải lại trang) — thay bằng API thật sau này.

export type Role = 'manager' | 'technician'
export type User = { id: string; email: string; name: string; role: Role }
export type Device = { code: string; name: string; location: string }
export type Ticket = {
  id: string
  deviceCode: string
  assigneeId: string
  dueAt: string
  note: string
  status: 'assigned' | 'in_progress' | 'submitted' | 'approved'
}
export type TicketEvent = { ticketId: string; actor: string; action: string; at: string }

// Tài khoản demo (mật khẩu chỉ dùng cho mock)
export const users: (User & { password: string })[] = [
  { id: 'manager', email: 'manager@gmail.com', password: '123456', name: 'Quản lý', role: 'manager' },
  { id: 'tech-a', email: 'tech-a@gmail.com', password: '123456', name: 'Nguyễn Văn A - Đội Cơ điện', role: 'technician' },
  { id: 'tech-b', email: 'tech-b@gmail.com', password: '123456', name: 'Trần Văn B - Đội Tự động hóa', role: 'technician' },
]

export const devices: Device[] = [
  { code: 'TB-001', name: 'Máy bơm nước chính', location: 'Khu A - Tầng hầm kỹ thuật' },
  { code: 'TB-002', name: 'Máy nén khí trung tâm', location: 'Khu B - Phòng phụ trợ 02' },
  { code: 'TB-003', name: 'Tủ điện phân phối B2', location: 'Khu C - Trạm biến áp ngoài trời' },
  { code: 'TB-004', name: 'Quạt thông gió xưởng 1', location: 'Khu D - Mái xưởng sản xuất 1' },
  { code: 'TB-005', name: 'Băng tải phân loại hàng', location: 'Khu E - Kho logistics thành phẩm' },
  { code: 'TB-006', name: 'Máy phát điện dự phòng 250kVA', location: 'Khu F - Nhà đặt máy phát độc lập' },
]

// 6 phiếu mẫu cho W06; mốc giờ tính theo lúc tải trang để lọc "quá hạn" luôn có dữ liệu
const H = 3600_000
const D = 24 * H
const at = (ms: number) => new Date(Date.now() + ms).toISOString()

export const tickets: Ticket[] = [
  { id: 'P001', deviceCode: 'TB-001', assigneeId: 'tech-a', dueAt: at(2 * D), note: 'Kiểm tra áp suất và rò rỉ', status: 'assigned' },
  { id: 'P002', deviceCode: 'TB-002', assigneeId: 'tech-a', dueAt: at(3 * H), note: 'Đã quét QR máy', status: 'in_progress' },
  { id: 'P003', deviceCode: 'TB-003', assigneeId: 'tech-b', dueAt: at(-2 * H), note: 'Kiểm tra tiếp điểm tủ điện', status: 'assigned' },
  { id: 'P004', deviceCode: 'TB-004', assigneeId: 'tech-a', dueAt: at(-1 * H), note: 'Đã tải ảnh và nộp', status: 'submitted' },
  { id: 'P005', deviceCode: 'TB-005', assigneeId: 'tech-b', dueAt: at(-2 * D), note: 'Đã duyệt bởi quản lý', status: 'approved' },
  { id: 'P006', deviceCode: 'TB-006', assigneeId: 'tech-a', dueAt: at(9 * H), note: 'Đang kiểm tra áp suất', status: 'in_progress' },
]

export const events: TicketEvent[] = [
  { ticketId: 'P001', actor: 'manager', action: 'tạo phiếu', at: at(-4 * H) },
  { ticketId: 'P002', actor: 'manager', action: 'tạo phiếu', at: at(-1 * D) },
  { ticketId: 'P002', actor: 'tech-a', action: 'bắt đầu', at: at(-2 * H) },
  { ticketId: 'P003', actor: 'manager', action: 'tạo phiếu', at: at(-2 * D) },
  { ticketId: 'P004', actor: 'manager', action: 'tạo phiếu', at: at(-2 * D) },
  { ticketId: 'P004', actor: 'tech-a', action: 'bắt đầu', at: at(-1 * D) },
  { ticketId: 'P004', actor: 'tech-a', action: 'nộp', at: at(-2 * H) },
  { ticketId: 'P005', actor: 'manager', action: 'tạo phiếu', at: at(-4 * D) },
  { ticketId: 'P005', actor: 'tech-b', action: 'bắt đầu', at: at(-3 * D) },
  { ticketId: 'P005', actor: 'tech-b', action: 'nộp', at: at(-2 * D - H) },
  { ticketId: 'P005', actor: 'manager', action: 'duyệt', at: at(-2 * D + H / 2) },
  { ticketId: 'P006', actor: 'manager', action: 'tạo phiếu', at: at(-1 * D) },
  { ticketId: 'P006', actor: 'tech-a', action: 'bắt đầu', at: at(-1 * H) },
]
