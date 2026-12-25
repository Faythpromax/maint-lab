// Khung chờ và báo lỗi tải dữ liệu dùng chung
import { errorText } from '../api'

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card table" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, i) => <div key={i} style={{ padding: 20 }}><div className="skel" /></div>)}
    </div>
  )
}

export function LoadError({ title, error, onRetry }: { title: string; error: unknown; onRetry: () => void }) {
  return (
    <div className="banner" role="alert">
      <span>{title}. {errorText(error)}</span>
      <button type="button" className="btn" onClick={onRetry}>Thử lại</button>
    </div>
  )
}
