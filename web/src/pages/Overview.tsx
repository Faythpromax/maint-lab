// W02: tổng quan — đếm từ danh sách phiếu của API, bấm số để mở W06 đã lọc
import { Link } from 'react-router'
import { listInspections } from '../api'
import { LoadError, Skeleton } from '../components/Feedback'
import { isOverdue, STATUS, STATUSES } from '../format'
import { useLoad } from '../useLoad'

export default function Overview({ onExpire }: { onExpire: () => void }) {
  const { data: list, error, reload } = useLoad(listInspections, onExpire)

  // Quá hạn là bộ đếm chéo, không cộng vào tổng
  const cards = list && [
    ...STATUSES.map((s) => ({ label: STATUS[s], to: `/tickets?status=${s}`, n: list.filter((t) => t.status === s).length })),
    { label: 'Quá hạn', to: '/tickets?overdue=1', n: list.filter(isOverdue).length },
  ]

  return (
    <>
      <div className="crumb">Hệ thống / Tổng quan công việc</div>
      <h1>Tổng quan công việc</h1>
      <p className="muted">Bấm vào từng con số để lọc danh sách phiếu tương ứng.</p>

      {error ? <LoadError title="Không tải được số liệu" error={error} onRetry={reload} />
        : !list || !cards ? <Skeleton />
          : list.length === 0 ? (
            <div className="card empty">
              <h3>Chưa có phiếu nào</h3>
              <p className="muted">Tạo thiết bị rồi giao phiếu</p>
              <Link className="btn primary" to="/devices">Đến danh sách thiết bị (W03)</Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginTop: 16 }}>
              {cards.map((c) => (
                <Link key={c.to} className="card" to={c.to} style={{ color: 'inherit', textDecoration: 'none' }}>
                  <div className="muted">{c.label}</div>
                  <h1>{c.n}</h1>
                  <span className="muted">phiếu</span>
                </Link>
              ))}
            </div>
          )}
    </>
  )
}
