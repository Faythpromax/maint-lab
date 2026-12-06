import { Link } from 'react-router'
import type { User } from '../mock/data'

// W06: danh sách phiếu kiểm tra — vòng này mới có nút tạo phiếu, danh sách làm sau
export default function TicketList({ role }: { role: User['role'] }) {
  return (
    <>
      <div className="row">
        <div>
          <div className="crumb">Hệ thống / Phiếu kiểm tra</div>
          <h1>Danh sách phiếu kiểm tra</h1>
          <p className="muted">Theo dõi và điều phối các phiếu kiểm tra thiết bị.</p>
        </div>
        {/* W05 chỉ dành cho quản lý nên kỹ thuật viên không thấy nút */}
        {role === 'manager' && <Link className="btn primary" to="/tickets/new">Tạo &amp; Giao phiếu</Link>}
      </div>
    </>
  )
}
