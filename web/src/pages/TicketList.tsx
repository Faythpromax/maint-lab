import { useRef } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { listInspections, listTechnicians } from '../api'
import type { Inspection, User } from '../api'
import { LoadError } from '../components/Feedback'
import { IconBan, IconChevron, IconClipboard, IconFilter, IconInfo, IconPlus, IconRefresh, IconX } from '../components/Icons'
import StatusBadge from '../components/StatusBadge'
import { avatarText, fmt, isOverdue, shortName, splitName, STATUS, STATUSES } from '../format'
import { useLoad } from '../useLoad'

const span = (ms: number) => {
  const m = Math.floor(ms / 60_000)
  if (m >= 24 * 60) return `${Math.floor(m / (24 * 60))} ngày`
  if (m >= 60) return `${Math.floor(m / 60)} giờ`
  return `${Math.max(1, m)} phút`
}
// Dòng phụ dưới hạn hoàn thành và màu của nó
const dueNote = (t: Inspection): [tone: string, text: string] => {
  if (t.status === 'approved') return ['', t.approvedAt ? `Duyệt lúc ${fmt(t.approvedAt)}` : 'Đã duyệt']
  if (t.status === 'submitted') {
    return t.submittedAt && t.submittedAt > t.dueAt ? ['late', 'Đã nộp trễ hạn'] : ['done', 'Đã nộp trước hạn']
  }
  const left = Date.parse(t.dueAt) - Date.now()
  if (left < 0) return ['late', `Quá hạn ${span(-left)}`]
  const today = new Date(t.dueAt).toDateString() === new Date().toDateString()
  return today ? ['today', `Hôm nay • Còn ${span(left)}`] : ['open', `Còn ${span(left)}`]
}
const withTeam = (name: string) => {
  const { person, team } = splitName(name)
  return team ? `${person} (${team})` : person
}

// W06: danh sách phiếu — server chỉ lọc theo quyền, bộ lọc chạy ở client và lưu trên URL
export default function TicketList({ user, onExpire }: { user: User; onExpire: () => void }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [params, setParams] = useSearchParams()
  const statusRef = useRef<HTMLSelectElement>(null)
  const manager = user.role === 'manager'
  // Kỹ thuật viên không có quyền (và không cần) lấy danh sách người nhận
  const { data, error, reload } = useLoad(
    () => Promise.all([listInspections(), manager ? listTechnicians() : []]),
    onExpire,
  )
  const [list, techs] = data ?? [undefined, []]
  const open = { state: { from: pathname + search } }

  // Giá trị lạ trên URL coi như không lọc; kỹ thuật viên không được lọc theo người nhận
  const statusParam = params.get('status')
  const status = STATUSES.find((s) => s === statusParam)
  const assignee = manager ? techs.find((u) => u.id === params.get('assignee')) : undefined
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
    (!status || t.status === status) && (!assignee || t.assignee.id === assignee.id) && (!overdue || isOverdue(t)))
  const count = (f: (t: Inspection) => boolean) => list?.filter(f).length ?? 0
  const noMatch = filtering && !!list?.length && shown?.length === 0
  const me = shortName(user.email)

  if (!error && !list) return <Loading manager={manager} />

  return (
    <>
      {!!error && <LoadError title="Không thể tải danh sách phiếu" error={error} onRetry={reload} />}

      <div className="row stat-head">
        <div className={error ? 'dim' : ''}>
          <div className="crumb">{manager ? <>Hệ thống / <b>Phiếu kiểm tra</b></> : <>Kỹ thuật / <b>Phiếu kiểm tra của tôi</b></>}</div>
          <div className="title">
            <h1>{manager ? 'Danh sách phiếu kiểm tra' : 'Phiếu kiểm tra được giao'}</h1>
            {list && (
              <span className={`pill${manager ? '' : ' mine'}`}>{manager ? `Tất cả ${list.length} phiếu` : `${list.length} phiếu của ${me}`}</span>
            )}
          </div>
          <p>
            {manager
              ? 'Theo dõi tiến độ, phân công và kiểm tra trạng thái phiếu bảo trì thiết bị'
              : <>Danh sách các công việc kiểm tra thiết bị được giao cho kỹ thuật viên <strong>{splitName(user.name).person} ({me})</strong></>}
          </p>
        </div>
        {/* W05 chỉ dành cho quản lý nên kỹ thuật viên không thấy nút */}
        {manager && <Link className="btn primary" to="/tickets/new"><IconPlus />Tạo &amp; Giao phiếu (W05)</Link>}
      </div>

      {!!error && (
        <div className="card empty plain">
          <div className="ring bad-ring"><IconBan /></div>
          <h3>Tải dữ liệu thất bại</h3>
          <p>Dữ liệu danh sách phiếu chưa thể tải về. Hãy kiểm tra kết nối mạng của bạn hoặc bấm nút bên dưới để thử lại truy vấn.</p>
          <button className="btn primary" onClick={reload}><IconRefresh />Thử lại ngay</button>
        </div>
      )}

      {!error && list && shown && (
        <>
          <div className="card row filters">
            <div className="group">
              <label>
                {manager ? 'Trạng thái:' : 'Trạng thái phiếu:'}
                <select ref={statusRef} className={status ? 'on' : ''} aria-label="Trạng thái" value={status ?? ''}
                  onChange={(e) => setFilter('status', e.target.value)}>
                  <option value="">Tất cả trạng thái ({list.length})</option>
                  {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]} - {count((t) => t.status === s)}</option>)}
                </select>
              </label>
              {manager && (
                <label>
                  Người nhận:
                  <select className={assignee ? 'on' : ''} aria-label="Người nhận" value={assignee?.id ?? ''}
                    onChange={(e) => setFilter('assignee', e.target.value)}>
                    <option value="">Tất cả kỹ thuật viên ({techs.length})</option>
                    {techs.map((u) => <option key={u.id} value={u.id}>{shortName(u.email)} ({splitName(u.name).person}) - {count((t) => t.assignee.id === u.id)} phiếu</option>)}
                  </select>
                </label>
              )}
              <label className={`toggle${overdue ? ' on' : ''}`}>
                <input type="checkbox" checked={overdue} onChange={(e) => setFilter('overdue', e.target.checked ? '1' : '')} />
                <span className="dot" />
                Chỉ xem phiếu Quá hạn
              </label>
              {manager
                ? !noMatch && <span className="count">Hiển thị: <strong>{shown.length}/{list.length}</strong> phiếu</span>
                : <span className="note"><IconInfo /><span>Bộ lọc <strong>Người nhận</strong> được ẩn tự động do hệ thống đã khóa dữ liệu theo tài khoản KTV.</span></span>}
            </div>
            <div className="group end">
              {noMatch && <button className="btn sm clear" onClick={clearFilters}><IconX />Bỏ bộ lọc</button>}
              <button className="btn sm" onClick={reload}><IconRefresh />Làm mới</button>
            </div>
          </div>

          {noMatch ? (
            <div className="card empty plain">
              <div className="ring grey-ring"><IconFilter /></div>
              <h3>Không có phiếu nào khớp với bộ lọc</h3>
              <p>
                Không tìm thấy phiếu nào
                {status && <> có trạng thái <b>{STATUS[status]}</b></>}
                {assignee && <> giao cho <b>{shortName(assignee.email)}</b></>}
                {overdue && <> đang ở tình trạng <b>Quá hạn</b></>}.
              </p>
              <div className="choices">
                <button className="btn primary" onClick={clearFilters}><IconRefresh />Xóa bộ lọc &amp; Xem tất cả phiếu</button>
                <button className="btn" onClick={() => statusRef.current?.focus()}>Chỉnh sửa điều kiện lọc</button>
              </div>
            </div>
          ) : shown.length === 0 ? (
            <div className="card empty plain">
              <div className="ring grey-ring"><IconClipboard /></div>
              <h3>Chưa có phiếu nào</h3>
              <p>{manager ? 'Tạo phiếu đầu tiên để giao việc cho kỹ thuật viên.' : 'Bạn chưa được giao phiếu kiểm tra nào.'}</p>
            </div>
          ) : (
            <div className="card table tickets">
              <table>
                <thead><tr><th>Mã phiếu</th><th>Thiết bị</th><th>Người nhận</th><th>Trạng thái</th><th>Hạn hoàn thành</th><th>Thao tác</th></tr></thead>
                <tbody>
                  {shown.map((t) => {
                    const [tone, note] = dueNote(t)
                    return (
                      <tr key={t.id} className={t.status} onClick={() => navigate(`/tickets/${t.id}`, open)}>
                        <td><span className="code mono">{t.code}</span><small>Tạo: {fmt(t.createdAt)}</small></td>
                        <td><b>{t.asset.code} • {t.asset.name}</b><small>{t.asset.location}</small></td>
                        <td>
                          {manager ? (
                            <div className="person">
                              <span className="avatar" aria-hidden="true">{avatarText(t.assignee.name)}</span>
                              <div><span>{shortName(t.assignee.email)}</span><small>{withTeam(t.assignee.name)}</small></div>
                            </div>
                          ) : <span className="chip">{shortName(t.assignee.email)} ({splitName(t.assignee.name).person})</span>}
                        </td>
                        <td><StatusBadge status={t.status} /></td>
                        <td><span className="due">{fmt(t.dueAt, true).replace(' ', ' • ')}</span><small className={tone}>{note}</small></td>
                        <td>
                          <Link to={`/tickets/${t.id}`} {...open} onClick={(e) => e.stopPropagation()}>Xem chi tiết (W07)<IconChevron /></Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="row tfoot">
                {manager ? (
                  <>
                    <span>Hiển thị <b>{shown.length}</b> trên <b>{list.length}</b> phiếu kiểm tra</span>
                    <i>Bấm vào bất kỳ dòng nào để mở màn hình Chi tiết phiếu &amp; Lịch sử (W07)</i>
                  </>
                ) : (
                  <>
                    <span>Hiển thị <b>{shown.length}</b> phiếu của kỹ thuật viên <b>{me}</b></span>
                    <i>* Dữ liệu do Server lọc độc lập; phiếu của người khác không được trả về trình duyệt.</i>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

// Khung 3: khung chờ cả trang, khớp 6 cột của bảng
function Loading({ manager }: { manager: boolean }) {
  const bar = (width: number, height = 16) => <div className="skel" style={{ width, height, maxWidth: '100%' }} />
  return (
    <div className="ticket-skel" aria-busy="true" aria-label="Đang tải">
      <div className="row stat-head">
        <div>{bar(128, 12)}{bar(256, 28)}{bar(384, 12)}</div>
        {manager && bar(176, 40)}
      </div>
      <div className="card row filters">
        <div className="group">{bar(176, 36)}{bar(192, 36)}{bar(144, 36)}</div>
        {bar(96, 32)}
      </div>
      <div className="card table">
        <div className="row skel-head">
          <span className="fetching"><span className="spin" />Đang tải danh sách phiếu từ máy chủ...</span>
          <span className="muted">Vui lòng chờ trong giây lát</span>
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="skel-row">
            {[64, 192, 112, 128, 128, 80].map((w, j) => j === 2
              ? <div key={j} className="who-cell"><div className="skel" /><div className="skel" /></div>
              : <div key={j}>{bar(w, j === 3 ? 24 : 16)}{j !== 3 && j !== 5 && <div className="skel sub" />}</div>)}
          </div>
        ))}
      </div>
    </div>
  )
}
