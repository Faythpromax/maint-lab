// W02: tổng quan — đếm từ danh sách phiếu của API, bấm số để mở W06 đã lọc
import { Link } from 'react-router'
import { listInspections } from '../api'
import { LoadError } from '../components/Feedback'
import { IconGear, IconInfo, IconLogo } from '../components/Icons'
import StatusBadge from '../components/StatusBadge'
import { isOverdue, STATUSES } from '../format'
import { useLoad } from '../useLoad'

// Quá hạn là bộ đếm chéo, không cộng vào tổng
const CARDS = [...STATUSES, 'overdue' as const]

const badge = (key: (typeof CARDS)[number]) => key === 'overdue'
  ? <span className="badge overview overdue">Quá hạn</span>
  : <StatusBadge status={key} variant="overview" short />

export default function Overview({ onExpire }: { onExpire: () => void }) {
  const { data: list, error, reload } = useLoad(listInspections, onExpire)

  if (!error && !list) {
    return (
      <div aria-busy="true" aria-label="Đang tải">
        <div className="row stat-head">
          <div>
            <div className="skel" style={{ width: 128, height: 14, marginBottom: 8 }} />
            <div className="skel" style={{ width: 256, height: 28 }} />
            <div className="skel" style={{ width: 384, height: 16, marginTop: 8 }} />
          </div>
          <div className="fetching" role="status"><span className="spin" />Đang lấy số liệu từ máy chủ...</div>
        </div>
        <div className="stats">
          {CARDS.map((key) => (
            <div key={key} className="card stat wait">
              <div className="row"><div className="skel" style={{ width: 80, height: 20 }} /><div className="skel" style={{ width: 48, height: 12 }} /></div>
              <div className="skel" style={{ width: 64, height: 36, margin: '12px 0' }} />
              <div className="foot"><div className="skel sub" style={{ width: 112 }} /></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const empty = !error && list?.length === 0

  return (
    <>
      <div className="stat-head">
        <div className="crumb">Hệ thống / <b>Tổng quan công việc</b></div>
        <h1>Tổng quan công việc</h1>
        {!error && (
          <p>Nhìn nhanh tình hình công việc bảo trì.{!empty && ' Bấm vào từng con số để lọc danh sách phiếu tương ứng.'}</p>
        )}
      </div>

      {!!error && <LoadError title="Không tải được số liệu" error={error} onRetry={reload} />}

      <div className="stats">
        {CARDS.map((key) => {
          if (error || !list) {
            return (
              <div key={key} className="card stat failed">
                <div className="row">{badge(key)}<span>Lỗi API</span></div>
                <b className="n">--</b>
                <div className="nodata"><IconInfo />Không có dữ liệu</div>
              </div>
            )
          }
          const n = list.filter(key === 'overdue' ? isOverdue : (t) => t.status === key).length
          return (
            <Link key={key} className={`card stat ${key}${empty ? ' dim' : ''}`} to={key === 'overdue' ? '/tickets?overdue=1' : `/tickets?status=${key}`}>
              {badge(key)}
              <div><b className={n ? 'n' : 'n zero'}>{n}</b> <span>phiếu</span></div>
            </Link>
          )
        })}
      </div>

      {empty && (
        <div className="card empty start">
          <span className="ring"><IconLogo /></span>
          <h3>Chưa có phiếu kiểm tra nào trong hệ thống</h3>
          <p>Quy trình làm việc: Hãy <strong>tạo thiết bị rồi giao phiếu</strong> cho kỹ thuật viên thực hiện kiểm tra tại hiện trường.</p>
          <Link className="btn primary" to="/devices"><IconGear />Đến danh sách thiết bị (W03)</Link>
        </div>
      )}
    </>
  )
}
