import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError, listDevices, listTickets, technicians } from '../mock/api'
import type { TicketListItem } from '../mock/api'
import type { Device, Ticket, User } from '../mock/data'

const STATUS: Record<Ticket['status'], string> = {
  assigned: 'Đã giao (assigned)',
  in_progress: 'Đang thực hiện (in_progress)',
  submitted: 'Chờ duyệt (submitted)',
  approved: 'Hoàn tất (approved)',
}
const STATUSES = Object.keys(STATUS) as Ticket['status'][]

const isOverdue = (t: Ticket) => t.status !== 'submitted' && t.status !== 'approved' && Date.parse(t.dueAt) < Date.now()

const pad = (n: number) => String(n).padStart(2, '0')
const fmt = (iso: string, year = false) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}${year ? `/${d.getFullYear()}` : ''} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const span = (ms: number) => {
  const m = Math.floor(ms / 60_000)
  if (m >= 24 * 60) return `${Math.floor(m / (24 * 60))} ngày`
  if (m >= 60) return `${Math.floor(m / 60)} giờ`
  return `${Math.max(1, m)} phút`
}
const dueNote = (t: TicketListItem) => {
  if (t.status === 'approved') return t.approvedAt ? `Duyệt lúc ${fmt(t.approvedAt)}` : 'Đã duyệt'
  if (t.status === 'submitted') return t.submittedAt && t.submittedAt > t.dueAt ? 'Đã nộp trễ hạn' : 'Đã nộp trước hạn'
  const left = Date.parse(t.dueAt) - Date.now()
  if (left < 0) return `Quá hạn ${span(-left)}`
  const today = new Date(t.dueAt).toDateString() === new Date().toDateString()
  return `${today ? 'Hôm nay • ' : ''}Còn ${span(left)}`
}

// W06: danh sách phiếu — server chỉ lọc theo quyền, bộ lọc chạy ở client và lưu trên URL
export default function TicketList({ user, onExpire }: { user: User; onExpire: () => void }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState<TicketListItem[] | null>(null)
  const [devices, setDevices] = useState<Device[]>([])
  const [failed, setFailed] = useState(false)
  const manager = user.role === 'manager'
  const techs = technicians()

  const fetchAll = () =>
    Promise.all([listTickets(user), listDevices()]).then(
      ([t, d]) => { setList(t); setDevices(d) },
      (e) => (e instanceof ApiError && e.kind === 'session' ? onExpire() : setFailed(true)),
    )
  const reload = () => { setList(null); setFailed(false); fetchAll() }
  // Chỉ tải một lần khi vào trang; "Làm mới"/"Thử lại" gọi reload
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchAll() }, [])

  // Giá trị lạ trên URL coi như không lọc; kỹ thuật viên không được lọc theo người nhận
  const statusParam = params.get('status')
  const status = STATUSES.find((s) => s === statusParam)
  const assignee = manager ? techs.find((u) => u.id === params.get('assignee'))?.id : undefined
  const overdue = params.get('overdue') === '1'
  const filtering = Boolean(status || assignee || overdue)

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next)
  }
  const clearFilters = () => {
    const next = new URLSearchParams(params)
    ;['status', 'assignee', 'overdue'].forEach((k) => next.delete(k))
    setParams(next)
  }

  const shown = list?.filter((t) =>
    (!status || t.status === status) && (!assignee || t.assigneeId === assignee) && (!overdue || isOverdue(t)))
  const count = (f: (t: TicketListItem) => boolean) => list?.filter(f).length ?? 0

  return (
    <>
      <div className="row">
        <div>
          <div className="crumb">Hệ thống / Phiếu kiểm tra</div>
          <h1>Danh sách phiếu kiểm tra</h1>
          <p className="muted">Theo dõi và điều phối các phiếu kiểm tra thiết bị.</p>
        </div>
        {/* W05 chỉ dành cho quản lý nên kỹ thuật viên không thấy nút */}
        {manager && <Link className="btn primary" to="/tickets/new">Tạo &amp; Giao phiếu</Link>}
      </div>

      <div className="card row" style={{ marginTop: 16, padding: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <select style={{ width: 'auto' }} aria-label="Trạng thái" value={status ?? ''} disabled={!list}
            onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">Tất cả trạng thái ({list?.length ?? 0})</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]} - {count((t) => t.status === s)}</option>)}
          </select>
          {manager && (
            <select style={{ width: 'auto' }} aria-label="Người nhận" value={assignee ?? ''} disabled={!list}
              onChange={(e) => setFilter('assignee', e.target.value)}>
              <option value="">Tất cả kỹ thuật viên ({techs.length})</option>
              {techs.map((u) => <option key={u.id} value={u.id}>{u.name} - {count((t) => t.assigneeId === u.id)} phiếu</option>)}
            </select>
          )}
          <label style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'center', fontWeight: 500 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={overdue} disabled={!list}
              onChange={(e) => setFilter('overdue', e.target.checked ? '1' : '')} />
            Chỉ xem phiếu quá hạn
          </label>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span className="muted">Hiển thị: <strong>{shown?.length ?? 0}/{list?.length ?? 0}</strong> phiếu</span>
          <button className="btn" disabled={!list} onClick={reload}>Làm mới</button>
        </div>
      </div>

      {/* Nội dung theo trạng thái: lỗi API / đang tải / rỗng / bảng */}
      {failed ? (
        <div className="banner">
          <span>Không thể tải danh sách phiếu. Không kết nối được máy chủ.</span>
          <button className="btn" onClick={reload}>Thử lại</button>
        </div>
      ) : !shown ? (
        <div className="card table">
          {[0, 1, 2, 3].map((i) => <div key={i} style={{ padding: 20 }}><div className="skel" /></div>)}
        </div>
      ) : shown.length === 0 ? (
        <div className="card empty">
          <h3>{filtering ? 'Không có phiếu khớp bộ lọc' : 'Chưa có phiếu nào'}</h3>
          {filtering && <>
            <p className="muted">Thử bỏ bớt điều kiện lọc để xem thêm phiếu.</p>
            <button className="btn primary" onClick={clearFilters}>Bỏ lọc</button>
          </>}
        </div>
      ) : (
        <div className="card table">
          <table>
            <thead><tr><th>Mã phiếu</th><th>Thiết bị</th><th>Người nhận</th><th>Trạng thái</th><th>Hạn hoàn thành</th><th /></tr></thead>
            <tbody>
              {shown.map((t) => {
                const d = devices.find((x) => x.code === t.deviceCode)
                const tech = techs.find((u) => u.id === t.assigneeId)
                return (
                  <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
                    <td><strong>{t.id}</strong><div className="muted">Tạo: {fmt(t.createdAt)}</div></td>
                    <td>{t.deviceCode}{d && ` • ${d.name}`}{d && <div className="muted">{d.location}</div>}</td>
                    <td>{tech?.name ?? t.assigneeId}</td>
                    <td>{STATUS[t.status]}</td>
                    <td>{fmt(t.dueAt, true)}<div className={isOverdue(t) ? 'err' : 'muted'}>{dueNote(t)}</div></td>
                    <td><Link to={`/tickets/${t.id}`} onClick={(e) => e.stopPropagation()}>Xem chi tiết</Link></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
